import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { ScrollToTop } from './ScrollToTop';
import { CartToast } from '../shop/CartToast';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../stores/authStore';
import { useCartStore } from '../../stores/cartStore';
import { useOrchardStore } from '../../stores/orchardStore';
import { syncFromSupabase, isRealSupabaseConfigured } from '../../lib/supabaseService';
import { isAdminDomain } from '../../lib/domain';

export function Layout() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin') || isAdminDomain();
  const { setUser, setSession, setProfile } = useAuthStore();

  useEffect(() => {
    // 1. Initial Data Sync from Supabase if configured
    if (isRealSupabaseConfigured()) {
      syncFromSupabase();
    }

    // Auto-sync when window re-gains focus or visibility
    const handleReFocus = () => {
      if (document.visibilityState === 'visible' && isRealSupabaseConfigured()) {
        syncFromSupabase();
      }
    };
    window.addEventListener('visibilitychange', handleReFocus);
    window.addEventListener('focus', handleReFocus);

    // 2. Auth State Listener (authoritative DB role lookup — never trust email substrings)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          let dbProfile: any = null;
          if (isRealSupabaseConfigured()) {
            const { data } = await (supabase.from('profiles') as any)
              .select('*')
              .eq('id', session.user.id)
              .maybeSingle();
            dbProfile = data;
          }

          setProfile({
            id: session.user.id,
            first_name: dbProfile?.first_name ?? session.user.user_metadata?.first_name ?? null,
            last_name: dbProfile?.last_name ?? session.user.user_metadata?.last_name ?? null,
            email: dbProfile?.email ?? session.user.email ?? null,
            phone: dbProfile?.phone ?? session.user.user_metadata?.phone ?? null,
            avatar_url: dbProfile?.avatar_url ?? null,
            role: dbProfile?.role === 'admin' ? 'admin' : 'customer',
            created_at: dbProfile?.created_at || session.user.created_at || new Date().toISOString(),
            updated_at: dbProfile?.updated_at || new Date().toISOString(),
          });
          if (isRealSupabaseConfigured()) {
            syncFromSupabase();
          }
        } else {
          setProfile(null);
          // Complete client-end wipe when logged out
          useCartStore.getState().clearCart();
          useOrchardStore.setState({ orders: [], visits: [], enquiries: [], inventoryLogs: [], activityLogs: [] });
          try {
            localStorage.removeItem('cart-storage');
          } catch (e) {}
        }
      }
    );

    return () => {
      window.removeEventListener('visibilitychange', handleReFocus);
      window.removeEventListener('focus', handleReFocus);
      authListener?.subscription.unsubscribe();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-mango-cream">
      <ScrollToTop />
      {!isAdmin && <Header />}
      <main className="flex-1">
        <Outlet />
      </main>
      {!isAdmin && <CartToast />}
      {!isAdmin && <Footer />}
    </div>
  );
}
