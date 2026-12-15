-- =========================================================================
-- Migration: Comprehensive Security Hardening (RLS, Storage, Admin Auth & Safe RPCs)
-- Run in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/zpievxxzwexmtcarzjzf/sql/new
-- =========================================================================

-- 1. Authoritative Admin Check Function (database role only, never email substring)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- 2. Fix Auth Signup Trigger: always default new accounts to 'customer'
--    Removes insecure `%admin%` email substring auto-promotion.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_first_name text;
  v_last_name text;
BEGIN
  v_full_name := NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', '')), '');
  v_first_name := COALESCE(
    NULLIF(TRIM(new.raw_user_meta_data->>'first_name'), ''),
    NULLIF(TRIM(new.raw_user_meta_data->>'given_name'), ''),
    NULLIF(split_part(COALESCE(v_full_name, ''), ' ', 1), '')
  );
  v_last_name := COALESCE(
    NULLIF(TRIM(new.raw_user_meta_data->>'last_name'), ''),
    NULLIF(TRIM(new.raw_user_meta_data->>'family_name'), ''),
    CASE
      WHEN v_full_name IS NOT NULL AND position(' ' IN v_full_name) > 0
      THEN NULLIF(TRIM(substring(v_full_name FROM position(' ' IN v_full_name) + 1)), '')
      ELSE NULL
    END
  );

  INSERT INTO public.profiles (id, first_name, last_name, email, phone, avatar_url, role)
  VALUES (
    new.id,
    v_first_name,
    v_last_name,
    new.email,
    new.raw_user_meta_data->>'phone',
    COALESCE(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
    'customer'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = excluded.email,
    first_name = COALESCE(excluded.first_name, profiles.first_name),
    last_name = COALESCE(excluded.last_name, profiles.last_name),
    phone = COALESCE(excluded.phone, profiles.phone),
    avatar_url = COALESCE(excluded.avatar_url, profiles.avatar_url);
  RETURN new;
END;
$$;

-- Clean up any accidentally auto-promoted `%admin%` accounts except verified owner
UPDATE public.profiles
SET role = 'customer'
WHERE role = 'admin'
  AND lower(email) NOT IN ('yashjpatel369@gmail.com');

-- 3. Lock Down public.profiles
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can manage profiles" ON public.profiles;

CREATE POLICY "Users read own profile or admin reads all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own profile without escalating role"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

CREATE POLICY "Admins manage profiles"
  ON public.profiles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Lock Down public.products & public.journal_articles
DROP POLICY IF EXISTS "Anyone can read available products" ON public.products;
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
DROP POLICY IF EXISTS "Admins can update products" ON public.products;

CREATE POLICY "Public reads active products"
  ON public.products FOR SELECT
  USING (true);

CREATE POLICY "Admins manage products"
  ON public.products FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Safe Atomic RPC for Authenticated Checkout Stock Decrement
CREATE OR REPLACE FUNCTION public.decrement_product_stock(
  p_product_id uuid,
  p_qty integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_qty IS NULL OR p_qty <= 0 THEN
    RETURN false;
  END IF;

  UPDATE public.products
  SET
    stock_quantity = GREATEST(0, stock_quantity - p_qty),
    updated_at = timezone('utc'::text, now())
  WHERE id = p_product_id;

  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.decrement_product_stock(uuid, integer) TO authenticated;

DROP POLICY IF EXISTS "Anyone can read published journal" ON public.journal_articles;
CREATE POLICY "Public reads published articles or admin reads all"
  ON public.journal_articles FOR SELECT
  USING (status = 'published' OR public.is_admin());

CREATE POLICY "Admins manage journal articles"
  ON public.journal_articles FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Lock Down public.trees & Column-Level PII Protection
REVOKE SELECT (adopter_name, adopter_phone, adopter_email) ON public.trees FROM anon;
GRANT SELECT (id, tree_id, variety, location_description, status, season, adoption_fee, min_guarantee_kg, photo_url, photos, sort_order, is_active, created_at, updated_at) ON public.trees TO anon;
GRANT SELECT ON public.trees TO authenticated;

DROP POLICY IF EXISTS "Anyone can read trees" ON public.trees;
DROP POLICY IF EXISTS "Admins can insert trees" ON public.trees;
DROP POLICY IF EXISTS "Admins can update trees" ON public.trees;
DROP POLICY IF EXISTS "Anyone can update trees" ON public.trees;

CREATE POLICY "Public reads tree catalog"
  ON public.trees FOR SELECT
  USING (true);

CREATE POLICY "Admins modify trees"
  ON public.trees FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Safe Atomic RPC for Authenticated Customers Adopting an Available Tree
CREATE OR REPLACE FUNCTION public.adopt_available_tree(
  p_tree_id text,
  p_name text,
  p_phone text,
  p_email text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to adopt a tree';
  END IF;

  UPDATE public.trees
  SET
    status = 'adopted',
    adopter_name = p_name,
    adopter_phone = p_phone,
    adopter_email = COALESCE(p_email, auth.jwt() ->> 'email'),
    updated_at = timezone('utc'::text, now())
  WHERE tree_id = p_tree_id
    AND status IN ('available', 'reserved');

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.adopt_available_tree(text, text, text, text) TO authenticated;

-- 6. Lock Down public.orders & public.order_items
DROP POLICY IF EXISTS "Anyone can read orders" ON public.orders;
DROP POLICY IF EXISTS "Public can read orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can create orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can update orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can delete orders" ON public.orders;

CREATE POLICY "Customers read own orders or admin reads all"
  ON public.orders FOR SELECT
  USING (
    public.is_admin()
    OR auth.uid() = user_id
    OR (auth.uid() IS NOT NULL AND lower(email) = lower(auth.jwt() ->> 'email'))
  );

CREATE POLICY "Authenticated users create own orders"
  ON public.orders FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (user_id = auth.uid() OR user_id IS NULL)
  );

CREATE POLICY "Only admins update orders"
  ON public.orders FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins delete orders"
  ON public.orders FOR DELETE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Anyone can read order_items" ON public.order_items;
DROP POLICY IF EXISTS "Public can read order_items" ON public.order_items;
DROP POLICY IF EXISTS "Anyone can insert order_items" ON public.order_items;
DROP POLICY IF EXISTS "Anyone can update order_items" ON public.order_items;
DROP POLICY IF EXISTS "Anyone can delete order_items" ON public.order_items;

CREATE POLICY "Users read own order_items or admin reads all"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.user_id = auth.uid() OR lower(o.email) = lower(auth.jwt() ->> 'email'))
    )
  );

CREATE POLICY "Authenticated users insert own order_items"
  ON public.order_items FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.user_id = auth.uid() OR o.user_id IS NULL)
    )
  );

CREATE POLICY "Only admins modify order_items"
  ON public.order_items FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 7. Lock Down public.adoptions, visit_requests, contact_enquiries
DROP POLICY IF EXISTS "Admins manage adoptions" ON public.adoptions;
CREATE POLICY "Users read own adoptions or admin manages all"
  ON public.adoptions FOR SELECT
  USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Admins manage adoptions"
  ON public.adoptions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Anyone can create visit requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Anyone can insert visit_requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Anyone can read visit_requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Public can read visit_requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Anyone can update visit_requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Admins can update visit_requests" ON public.visit_requests;
DROP POLICY IF EXISTS "Anyone can delete visit_requests" ON public.visit_requests;

CREATE POLICY "Public submits visit requests"
  ON public.visit_requests FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users read own visits or admin reads all"
  ON public.visit_requests FOR SELECT
  USING (
    public.is_admin()
    OR (auth.uid() IS NOT NULL AND lower(email) = lower(auth.jwt() ->> 'email'))
  );

CREATE POLICY "Only admins update or delete visit_requests"
  ON public.visit_requests FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Anyone can create contact enquiries" ON public.contact_enquiries;
DROP POLICY IF EXISTS "Anyone can select contact enquiries" ON public.contact_enquiries;
DROP POLICY IF EXISTS "Anyone can update contact enquiries" ON public.contact_enquiries;
DROP POLICY IF EXISTS "Anyone can delete contact enquiries" ON public.contact_enquiries;

CREATE POLICY "Authenticated users create own contact enquiries"
  ON public.contact_enquiries FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND (user_id = auth.uid() OR user_id IS NULL));

CREATE POLICY "Users read own enquiries or admin reads all"
  ON public.contact_enquiries FOR SELECT
  USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Only admins update or delete enquiries"
  ON public.contact_enquiries FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. Lock Down Admin-Only Operational Tables
DROP POLICY IF EXISTS "Anyone can read packaging_inventory" ON public.packaging_inventory;
DROP POLICY IF EXISTS "Public can read packaging" ON public.packaging_inventory;
DROP POLICY IF EXISTS "Admins can insert packaging" ON public.packaging_inventory;
DROP POLICY IF EXISTS "Admins can update packaging" ON public.packaging_inventory;
DROP POLICY IF EXISTS "Anyone can update packaging_inventory" ON public.packaging_inventory;
DROP POLICY IF EXISTS "Anyone can insert packaging_inventory" ON public.packaging_inventory;

CREATE POLICY "Only admins access packaging_inventory"
  ON public.packaging_inventory FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Anyone can read inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Public can read inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Anyone can insert inventory_logs" ON public.inventory_logs;
DROP POLICY IF EXISTS "Admins can insert inventory_logs" ON public.inventory_logs;

CREATE POLICY "Only admins access inventory_logs"
  ON public.inventory_logs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Anyone can read admin_activity_logs" ON public.admin_activity_logs;
DROP POLICY IF EXISTS "Public can read activity_logs" ON public.admin_activity_logs;
DROP POLICY IF EXISTS "Anyone can insert admin_activity_logs" ON public.admin_activity_logs;
DROP POLICY IF EXISTS "Admins can insert activity_logs" ON public.admin_activity_logs;

CREATE POLICY "Only admins access admin_activity_logs"
  ON public.admin_activity_logs FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 9. Harden Storage Buckets (5 MB max, image MIME allowlist, Admin-only uploads)
UPDATE storage.buckets
SET
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id IN ('tree-adoptions', 'journal-media');

DROP POLICY IF EXISTS "Admin Upload Tree Photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin Upload Journal Photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin Manage Tree Photos" ON storage.objects;
DROP POLICY IF EXISTS "Admin Manage Journal Photos" ON storage.objects;

CREATE POLICY "Admin Upload Tree Photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'tree-adoptions' AND public.is_admin());

CREATE POLICY "Admin Manage Tree Photos"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'tree-adoptions' AND public.is_admin());

CREATE POLICY "Admin Delete Tree Photos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'tree-adoptions' AND public.is_admin());

CREATE POLICY "Admin Upload Journal Photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'journal-media' AND public.is_admin());

CREATE POLICY "Admin Manage Journal Photos"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'journal-media' AND public.is_admin());

CREATE POLICY "Admin Delete Journal Photos"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'journal-media' AND public.is_admin());
