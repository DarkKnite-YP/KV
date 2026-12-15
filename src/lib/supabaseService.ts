import { supabase } from './supabase';
import { useOrchardStore } from '../stores/orchardStore';
import { useAuthStore } from '../stores/authStore';
import { MOCK_PRODUCTS, MOCK_TREES, MOCK_JOURNAL_ARTICLES } from './mockData';
import { getTreePhotos } from './utils';
import type { Product, Tree, JournalArticle } from '../types/database';

const PUBLIC_TREE_COLUMNS =
  'id, tree_id, variety, location_description, status, season, adoption_fee, min_guarantee_kg, photo_url, photos, sort_order, is_active, created_at, updated_at';

export const isRealSupabaseConfigured = (): boolean => {
  const url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && !url.includes('placeholder') && url.startsWith('https://'));
};

/**
 * Updates a signed-in user's phone number in profile + auth metadata
 * whenever they enter it on any site form (e.g. Google OAuth users with no phone yet).
 */
export async function syncUserPhoneIfMissing(
  rawPhone?: string | null,
  forceUpdate = false
): Promise<void> {
  const cleanPhone = (rawPhone || '').trim();
  if (!cleanPhone) return;

  const { user, profile, setProfile, setUser } = useAuthStore.getState();
  if (!user) return;

  const existingPhone = (profile?.phone || user.user_metadata?.phone || '').trim();
  if (existingPhone && !forceUpdate) return;

  const now = new Date().toISOString();

  if (profile) {
    setProfile({ ...profile, phone: cleanPhone, updated_at: now });
  }
  setUser({
    ...user,
    user_metadata: { ...(user.user_metadata || {}), phone: cleanPhone },
  });

  if (!isRealSupabaseConfigured()) return;

  try {
    await (supabase.from('profiles') as any)
      .update({ phone: cleanPhone, updated_at: now })
      .eq('id', user.id);

    await supabase.auth.updateUser({
      data: { phone: cleanPhone },
    });
  } catch (err) {
    console.warn('Could not sync user phone number:', err);
  }
}

/**
 * Pulls all live data from Supabase and hydrates the Zustand store
 */
export async function syncFromSupabase(): Promise<{ success: boolean; message: string }> {
  if (!isRealSupabaseConfigured()) {
    return { success: false, message: 'Supabase URL/Anon key not configured in .env' };
  }

  try {
    const authState = useAuthStore.getState();
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData?.session;
    const isAuthenticated = Boolean(session?.user);
    const isAdmin = Boolean(isAuthenticated && authState.profile?.role === 'admin');
    const userEmail = session?.user?.email?.toLowerCase();

    // 1. Fetch Products (public catalog)
    const { data: dbProducts, error: prodErr } = await supabase
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true });

    // Auto-seed only when an authorized Admin hits an empty DB
    if (!prodErr && (!dbProducts || dbProducts.length === 0) && isAdmin) {
      await seedDatabaseToSupabase();
      return { success: true, message: 'Database was empty; automatically seeded and synced from cloud!' };
    }

    if (!prodErr && dbProducts && dbProducts.length > 0) {
      useOrchardStore.setState({ products: dbProducts as Product[] });
    }

    // 2. Fetch Trees (public catalog omits adopter PII for anonymous visitors)
    const { data: dbTrees, error: treeErr } = await (supabase.from('trees') as any)
      .select(isAdmin ? '*' : PUBLIC_TREE_COLUMNS)
      .order('tree_id', { ascending: true });

    if (!treeErr && dbTrees && dbTrees.length > 0) {
      let ownAdoptionsMap: Record<string, { adopter_name: string | null; adopter_phone: string | null; adopter_email: string | null }> = {};
      if (isAuthenticated && !isAdmin && userEmail) {
        const { data: myTrees } = await (supabase.from('trees') as any)
          .select('tree_id, adopter_name, adopter_phone, adopter_email')
          .ilike('adopter_email', userEmail)
          .in('status', ['adopted', 'reserved']);
        if (myTrees) {
          myTrees.forEach((mt: any) => {
            ownAdoptionsMap[mt.tree_id] = {
              adopter_name: mt.adopter_name,
              adopter_phone: mt.adopter_phone,
              adopter_email: mt.adopter_email,
            };
          });
        }
      }

      const normalizedTrees = dbTrees.map((t: any) => {
        const photos = getTreePhotos(t);
        const isAssigned = t.status === 'adopted' || t.status === 'reserved';
        const ownMeta = ownAdoptionsMap[t.tree_id];
        const adopterName = isAssigned ? (ownMeta?.adopter_name ?? t.adopter_name ?? null) : null;
        const adopterPhone = isAssigned ? (ownMeta?.adopter_phone ?? t.adopter_phone ?? null) : null;
        const adopterEmail = isAssigned ? (ownMeta?.adopter_email ?? t.adopter_email ?? null) : null;
        const hasAdopterData = Boolean(adopterName || adopterPhone || adopterEmail);

        return {
          ...t,
          adopter_name: adopterName,
          adopter_phone: adopterPhone,
          adopter_email: adopterEmail,
          adopter_info:
            isAssigned && hasAdopterData
              ? t.adopter_info || {
                  name: adopterName || 'Orchard Patron',
                  phone: adopterPhone || '',
                  email: adopterEmail || undefined,
                }
              : undefined,
          photo_url: photos[0] || null,
          photos,
        };
      });
      useOrchardStore.setState({ trees: normalizedTrees as Tree[] });
    }

    // 3. Fetch Journal Articles
    const { data: dbArticles, error: artErr } = await supabase
      .from('journal_articles')
      .select('*')
      .order('published_at', { ascending: false });

    if (!artErr && dbArticles && dbArticles.length > 0) {
      useOrchardStore.setState({ articles: dbArticles as JournalArticle[] });
    }

    // 4. Fetch Packaging Inventory
    const { data: dbPackaging, error: packErr } = await supabase
      .from('packaging_inventory')
      .select('*');

    if (!packErr && dbPackaging && dbPackaging.length > 0) {
      useOrchardStore.setState({ packaging: dbPackaging as any });
    }

    if (!isAuthenticated) {
      useOrchardStore.setState({ orders: [], visits: [], enquiries: [], inventoryLogs: [], activityLogs: [] });
      return { success: true, message: 'Synced public orchard catalog from Supabase.' };
    }

    // 5. Fetch Visit Requests (RLS restricts to user/admin)
    const { data: dbVisits, error: visitErr } = await supabase
      .from('visit_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (!visitErr && dbVisits) {
      const mappedVisits = dbVisits.map((v: any) => ({
        id: v.id,
        request_number: v.request_number || `KV-VISIT-${v.id.slice(0, 6).toUpperCase()}`,
        name: v.name,
        phone: v.phone,
        email: v.email,
        preferred_date: v.preferred_date,
        number_of_visitors: v.number_of_visitors,
        message: v.message || v.notes || null,
        status: v.status,
        admin_notes: v.admin_notes || undefined,
        cancelled_reason: v.cancelled_reason || undefined,
        created_at: v.created_at,
      }));
      useOrchardStore.setState({ visits: mappedVisits as any });
    }

    // 6. Fetch Orders with order_items (RLS restricts to owner/admin)
    const { data: dbOrders, error: orderErr } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (!orderErr && dbOrders) {
      const mappedOrders = dbOrders
        .filter((o: any) => !o.order_number?.startsWith('TEST-PERM'))
        .map((o: any) => {
          const notes = o.notes || '';
          let itemsSummary = o.collection_type || '';
          let itemsCount = o.quantity || 1;
          let customerNotes = notes;

          // Helper to check if a string is a landmark/address rather than a collection
          const isNotProduct = (val: string) => {
            if (!val) return true;
            const l = val.toLowerCase().trim();
            if (l.startsWith('near ') || l.includes('pnb') || l.includes('landmark') || l.includes('floor') || l.includes('sector') || l.includes('doorbell') || l.includes('leave with')) return true;
            return false;
          };

          // 1. If order_items are present, derive exact collection summary and quantity
          if (o.order_items && o.order_items.length > 0) {
            itemsSummary = o.order_items.map((i: any) => `${i.quantity}x ${i.product_name}`).join(', ');
            itemsCount = o.order_items.reduce((sum: number, i: any) => sum + (i.quantity || 1), 0);
            if (notes.includes('| Notes:')) {
              customerNotes = notes.split('| Notes:')[1].trim();
            } else if (notes.startsWith('Items:')) {
              customerNotes = '';
            }
          } else if (notes.includes('Items:')) {
            // 2. Parse Items: ... from notes
            const afterItems = notes.split('Items:')[1];
            if (afterItems.includes('| Notes:')) {
              const parts = afterItems.split('| Notes:');
              itemsSummary = parts[0].trim();
              customerNotes = parts[1].trim();
            } else {
              itemsSummary = afterItems.trim();
              customerNotes = '';
            }
            const matchQty = itemsSummary.match(/^(\d+)x/);
            if (matchQty) itemsCount = parseInt(matchQty[1], 10);
          }

          // Safety guard: if itemsSummary is empty or mistaken for address/landmark notes
          if (!itemsSummary || isNotProduct(itemsSummary)) {
            if (isNotProduct(itemsSummary) && (!customerNotes || customerNotes === itemsSummary)) {
              customerNotes = itemsSummary;
            }
            if (notes.toLowerCase().includes('signature')) {
              itemsSummary = 'Signature Harvest';
            } else if (notes.toLowerCase().includes('golden')) {
              itemsSummary = 'Golden Kesar';
            } else if (notes.toLowerCase().includes('premium')) {
              itemsSummary = 'Premium Kesar';
            } else if (o.total_amount === 175000) {
              itemsSummary = '1x Signature Harvest';
            } else if (o.total_amount === 530000) {
              itemsSummary = '3x Signature Harvest';
            } else {
              itemsSummary = 'Gir Kesar Mango Collection';
            }
          }

          return {
            id: o.id,
            order_number: o.order_number,
            customer_name: o.customer_name,
            phone: o.phone,
            email: o.email,
            order_date: o.created_at ? o.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
            items_summary: itemsSummary,
            items_count: itemsCount,
            collection_type: itemsSummary,
            quantity: itemsCount,
            subtotal: o.subtotal,
            shipping_amount: o.shipping_amount,
            total_amount: o.total_amount,
            status: o.status,
            payment_status: o.payment_status,
            delivery_address: o.delivery_address || {},
            courier_name: o.courier_name,
            tracking_number: o.tracking_number,
            dispatch_date: o.dispatch_date,
            notes: customerNotes || notes,
          };
        });
      useOrchardStore.setState({ orders: mappedOrders });
    }

    if (isAdmin) {
      // 7. Fetch Inventory Logs (Admin only)
      const { data: dbInvLogs } = await supabase
        .from('inventory_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (dbInvLogs && dbInvLogs.length > 0) {
        useOrchardStore.setState({ inventoryLogs: dbInvLogs as any });
      }

      // 8. Fetch Activity Logs (Admin only)
      const { data: dbActLogs } = await supabase
        .from('admin_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (dbActLogs && dbActLogs.length > 0) {
        useOrchardStore.setState({ activityLogs: dbActLogs as any });
      }
    }

    // 9. Fetch Contact Enquiries (RLS restricts to owner/admin)
    const { data: dbEnquiries, error: enqErr } = await supabase
      .from('contact_enquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (!enqErr && dbEnquiries) {
      useOrchardStore.setState({ enquiries: dbEnquiries as any });
    }

    return { success: true, message: 'Successfully synced all data from Supabase!' };
  } catch (err: any) {
    console.error('Error syncing from Supabase:', err);
    return { success: false, message: err.message || 'Unknown sync error' };
  }
}

/**
 * Seeds initial products, 100 trees, packaging materials, and journal posts
 * into a newly created Supabase database if tables are currently empty.
 */
export async function seedDatabaseToSupabase(): Promise<{ success: boolean; message: string }> {
  if (!isRealSupabaseConfigured()) {
    return { success: false, message: 'Please provide real Supabase credentials in .env first.' };
  }

  try {
    // 1. Seed Products if empty
    const { count: prodCount } = await supabase.from('products').select('*', { count: 'exact', head: true });
    if (prodCount === 0 || prodCount === null) {
      const productsToInsert = MOCK_PRODUCTS.map((p) => ({
        name: p.name,
        slug: p.slug,
        tagline: p.tagline,
        description: p.description,
        short_description: p.short_description,
        price: p.price,
        compare_price: p.compare_price,
        weight_kg: p.weight_kg,
        mango_count: p.mango_count,
        min_weight_g: p.min_weight_g,
        is_bagged: p.is_bagged,
        stock_quantity: p.stock_quantity,
        is_available: p.is_available,
        sort_order: p.sort_order,
        seo_title: p.seo_title,
        seo_description: p.seo_description,
      }));
      await supabase.from('products').insert(productsToInsert as any);
    }

    // 2. Seed 100 Trees if empty
    const { count: treeCount } = await supabase.from('trees').select('*', { count: 'exact', head: true });
    if (treeCount === 0 || treeCount === null) {
      const treesToInsert = MOCK_TREES.map((t) => ({
        tree_id: t.tree_id,
        variety: t.variety,
        location_description: t.location_description,
        photo_url: t.photo_url,
        status: t.status,
        season: t.season,
        adoption_fee: t.adoption_fee,
        min_guarantee_kg: t.min_guarantee_kg,
        sort_order: t.sort_order,
        is_active: t.is_active,
      }));
      // Insert in chunks of 50 to avoid request size limits
      await supabase.from('trees').insert(treesToInsert.slice(0, 50) as any);
      await supabase.from('trees').insert(treesToInsert.slice(50) as any);
    }

    // 3. Seed Journal Articles if empty
    const { count: artCount } = await supabase.from('journal_articles').select('*', { count: 'exact', head: true });
    if (artCount === 0 || artCount === null) {
      const articlesToInsert = MOCK_JOURNAL_ARTICLES.map((a) => ({
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        content: a.content,
        cover_image_url: a.cover_image_url,
        cover_image_alt: a.cover_image_alt,
        category: a.category,
        tags: a.tags,
        season: a.season,
        status: a.status,
        is_featured: a.is_featured,
        author_name: a.author_name,
        reading_time_min: a.reading_time_min,
        seo_title: a.seo_title,
        seo_description: a.seo_description,
        published_at: a.published_at,
      }));
      await supabase.from('journal_articles').insert(articlesToInsert as any);
    }

    // 4. Seed Packaging Inventory if empty
    const { count: packCount } = await supabase.from('packaging_inventory').select('*', { count: 'exact', head: true });
    if (packCount === 0 || packCount === null) {
      const packagingToInsert = [
        { name: '10 kg Heavy-Duty Corrugated Boxes', sku: 'BOX-10KG-STD', category: 'boxes', current_stock: 450, min_threshold: 100, unit: 'boxes' },
        { name: '10 kg Premium Ventilated Boxes (Gold Print)', sku: 'BOX-10KG-PREM', category: 'boxes', current_stock: 320, min_threshold: 80, unit: 'boxes' },
        { name: '12-Mango Luxury Rigid Gift Presentation Box', sku: 'BOX-12M-SIGN', category: 'boxes', current_stock: 180, min_threshold: 50, unit: 'boxes' },
        { name: 'Breathable Fruit Protection Bags (Double-Layer)', sku: 'BAG-FRUIT-PROT', category: 'bags', current_stock: 4500, min_threshold: 1000, unit: 'bags' },
        { name: 'Natural Soft Wood Wool Cushioning Material', sku: 'CUSH-WOOD-WOOL', category: 'cushioning', current_stock: 350, min_threshold: 80, unit: 'kg' },
        { name: 'Orchard Authenticity & Batch Inspection Labels', sku: 'LBL-AUTH-SEAL', category: 'labels', current_stock: 2800, min_threshold: 500, unit: 'labels' },
      ];
      await supabase.from('packaging_inventory').insert(packagingToInsert as any);
    }

    // Sync back
    await syncFromSupabase();

    return { success: true, message: 'Database seeded successfully with all products, 100 trees, articles, and packaging materials!' };
  } catch (err: any) {
    console.error('Error seeding Supabase database:', err);
    return { success: false, message: err.message || 'Seeding failed' };
  }
}
