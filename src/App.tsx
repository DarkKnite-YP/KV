import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider, useRouteError } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Layout } from './components/layout';
import { PageLoading, BrandLogo, Button } from './components/ui';
import { isAdminDomain } from './lib/domain';

const CHUNK_RELOAD_KEY = 'kv_chunk_reload_at';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('ChunkLoadError')
  );
}

function tryAutoReloadOnce(): boolean {
  try {
    const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (Date.now() - lastReload > 15000) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {}
  return false;
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (err) {
      if (isChunkLoadError(err) && tryAutoReloadOnce()) {
        // Keep promise pending briefly while browser executes reload
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

function RouteErrorFallback() {
  const error = useRouteError();
  const isChunkErr = isChunkLoadError(error);

  return (
    <div className="min-h-screen bg-mango-cream flex items-center justify-center p-4">
      <div className="bg-white rounded-softer shadow-card border border-charcoal/10 max-w-md w-full p-8 text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo variant="secondary" tone="dark" />
        </div>
        <h1 className="font-display text-3xl text-charcoal">
          {isChunkErr ? 'New Version Available' : 'Something Went Wrong'}
        </h1>
        <p className="font-body text-sm text-charcoal/70 leading-relaxed">
          {isChunkErr
            ? 'We recently updated Kesari Van. Please refresh your page to load the latest version.'
            : 'An unexpected issue occurred while loading this page. Refreshing usually resolves it.'}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            onClick={() => window.location.reload()}
            variant="primary"
            size="md"
            fullWidth
          >
            Refresh Page
          </Button>
          <Button href="/" variant="outline" size="md" fullWidth>
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Lazy-loaded pages ───

// Core pages (keep HomePage eager so initial load has zero Suspense layout shift)
import HomePage from './pages/HomePage';
const OurStoryPage = lazyWithRetry(() => import('./pages/OurStoryPage'));
const OrchardPage = lazyWithRetry(() => import('./pages/OrchardPage'));
const FarmingPracticesPage = lazyWithRetry(() => import('./pages/FarmingPracticesPage'));

// Shop
const ShopPage = lazyWithRetry(() => import('./pages/shop/ShopPage'));
const ProductDetailPage = lazyWithRetry(() => import('./pages/shop/ProductDetailPage'));
const CartPage = lazyWithRetry(() => import('./pages/shop/CartPage'));
const CheckoutPage = lazyWithRetry(() => import('./pages/shop/CheckoutPage'));
const OrderSuccessPage = lazyWithRetry(() => import('./pages/shop/OrderSuccessPage'));

// Adopt
const AdoptPage = lazyWithRetry(() => import('./pages/adopt/AdoptPage'));
const TreeDetailPage = lazyWithRetry(() => import('./pages/adopt/TreeDetailPage'));
const HowItWorksPage = lazyWithRetry(() => import('./pages/adopt/HowItWorksPage'));
const AdoptionCheckoutPage = lazyWithRetry(() => import('./pages/adopt/AdoptionCheckoutPage'));
const AdoptionSuccessPage = lazyWithRetry(() => import('./pages/adopt/AdoptionSuccessPage'));

// Visit & Journal
const VisitPage = lazyWithRetry(() => import('./pages/VisitPage'));
const JournalPage = lazyWithRetry(() => import('./pages/journal/JournalPage'));
const JournalArticlePage = lazyWithRetry(() => import('./pages/journal/JournalArticlePage'));

// Info & Contact
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));
const FAQPage = lazyWithRetry(() => import('./pages/FAQPage'));

// Legal
const ShippingPage = lazyWithRetry(() => import('./pages/legal/ShippingPage'));
const RefundPolicyPage = lazyWithRetry(() => import('./pages/legal/RefundPolicyPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/legal/PrivacyPolicyPage'));
const TermsPage = lazyWithRetry(() => import('./pages/legal/TermsPage'));
const AdoptionTermsPage = lazyWithRetry(() => import('./pages/legal/AdoptionTermsPage'));

// Account
const AccountPage = lazyWithRetry(() => import('./pages/account/AccountPage'));
const AccountOrdersPage = lazyWithRetry(() => import('./pages/account/AccountOrdersPage'));
const AccountOrderDetailPage = lazyWithRetry(() => import('./pages/account/AccountOrderDetailPage'));
const AccountAdoptionsPage = lazyWithRetry(() => import('./pages/account/AccountAdoptionsPage'));
const AccountAdoptionDetailPage = lazyWithRetry(() => import('./pages/account/AccountAdoptionDetailPage'));
const AccountAddressesPage = lazyWithRetry(() => import('./pages/account/AccountAddressesPage'));
const AccountProfilePage = lazyWithRetry(() => import('./pages/account/AccountProfilePage'));
const AccountVisitsPage = lazyWithRetry(() => import('./pages/account/AccountVisitsPage'));

// Admin
const AdminDashboard = lazyWithRetry(() => import('./pages/admin/AdminDashboard'));
const AdminGuard = lazyWithRetry(() => import('./components/admin/AdminGuard'));
const ResetPasswordPage = lazyWithRetry(() => import('./pages/auth/ResetPasswordPage'));

// 404
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));

const router = isAdminDomain()
  ? createBrowserRouter([
      {
        path: '/',
        element: <Layout />,
        errorElement: <RouteErrorFallback />,
        children: [
          {
            index: true,
            element: (
              <Suspense fallback={<PageLoading />}>
                <AdminGuard>
                  <AdminDashboard />
                </AdminGuard>
              </Suspense>
            ),
          },
          {
            path: 'reset-password',
            element: (
              <Suspense fallback={<PageLoading />}>
                <ResetPasswordPage />
              </Suspense>
            ),
          },
          {
            path: '*',
            element: (
              <Suspense fallback={<PageLoading />}>
                <AdminGuard>
                  <AdminDashboard />
                </AdminGuard>
              </Suspense>
            ),
          },
        ],
      },
    ])
  : createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteErrorFallback />,
    children: [
      {
        index: true,
        element: (
          <Suspense fallback={<PageLoading />}>
            <HomePage />
          </Suspense>
        ),
      },
      {
        path: 'our-story',
        element: (
          <Suspense fallback={<PageLoading />}>
            <OurStoryPage />
          </Suspense>
        ),
      },
      {
        path: 'orchard',
        element: (
          <Suspense fallback={<PageLoading />}>
            <OrchardPage />
          </Suspense>
        ),
      },
      {
        path: 'farming-practices',
        element: (
          <Suspense fallback={<PageLoading />}>
            <FarmingPracticesPage />
          </Suspense>
        ),
      },
      // Shop
      {
        path: 'shop',
        element: (
          <Suspense fallback={<PageLoading />}>
            <ShopPage />
          </Suspense>
        ),
      },
      {
        path: 'shop/:slug',
        element: (
          <Suspense fallback={<PageLoading />}>
            <ProductDetailPage />
          </Suspense>
        ),
      },
      {
        path: 'cart',
        element: (
          <Suspense fallback={<PageLoading />}>
            <CartPage />
          </Suspense>
        ),
      },
      {
        path: 'checkout',
        element: (
          <Suspense fallback={<PageLoading />}>
            <CheckoutPage />
          </Suspense>
        ),
      },
      {
        path: 'order-success',
        element: (
          <Suspense fallback={<PageLoading />}>
            <OrderSuccessPage />
          </Suspense>
        ),
      },
      // Adopt
      {
        path: 'adopt-a-tree',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AdoptPage />
          </Suspense>
        ),
      },
      {
        path: 'adopt-a-tree/how-it-works',
        element: (
          <Suspense fallback={<PageLoading />}>
            <HowItWorksPage />
          </Suspense>
        ),
      },
      {
        path: 'adopt-a-tree/checkout',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AdoptionCheckoutPage />
          </Suspense>
        ),
      },
      {
        path: 'adopt-a-tree/:treeId',
        element: (
          <Suspense fallback={<PageLoading />}>
            <TreeDetailPage />
          </Suspense>
        ),
      },
      {
        path: 'adoption-success',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AdoptionSuccessPage />
          </Suspense>
        ),
      },
      // Visit & Journal
      {
        path: 'visit',
        element: (
          <Suspense fallback={<PageLoading />}>
            <VisitPage />
          </Suspense>
        ),
      },
      {
        path: 'journal',
        element: (
          <Suspense fallback={<PageLoading />}>
            <JournalPage />
          </Suspense>
        ),
      },
      {
        path: 'journal/:slug',
        element: (
          <Suspense fallback={<PageLoading />}>
            <JournalArticlePage />
          </Suspense>
        ),
      },
      // Info
      {
        path: 'contact',
        element: (
          <Suspense fallback={<PageLoading />}>
            <ContactPage />
          </Suspense>
        ),
      },
      {
        path: 'faq',
        element: (
          <Suspense fallback={<PageLoading />}>
            <FAQPage />
          </Suspense>
        ),
      },
      // Legal
      {
        path: 'shipping',
        element: (
          <Suspense fallback={<PageLoading />}>
            <ShippingPage />
          </Suspense>
        ),
      },
      {
        path: 'refund-policy',
        element: (
          <Suspense fallback={<PageLoading />}>
            <RefundPolicyPage />
          </Suspense>
        ),
      },
      {
        path: 'privacy-policy',
        element: (
          <Suspense fallback={<PageLoading />}>
            <PrivacyPolicyPage />
          </Suspense>
        ),
      },
      {
        path: 'terms',
        element: (
          <Suspense fallback={<PageLoading />}>
            <TermsPage />
          </Suspense>
        ),
      },
      {
        path: 'adoption-terms',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AdoptionTermsPage />
          </Suspense>
        ),
      },
      // Account
      {
        path: 'account',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountPage />
          </Suspense>
        ),
      },
      {
        path: 'account/orders',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountOrdersPage />
          </Suspense>
        ),
      },
      {
        path: 'account/orders/:id',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountOrderDetailPage />
          </Suspense>
        ),
      },
      {
        path: 'account/adoptions',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountAdoptionsPage />
          </Suspense>
        ),
      },
      {
        path: 'account/adoptions/:id',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountAdoptionDetailPage />
          </Suspense>
        ),
      },
      {
        path: 'account/addresses',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountAddressesPage />
          </Suspense>
        ),
      },
      {
        path: 'account/profile',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountProfilePage />
          </Suspense>
        ),
      },
      {
        path: 'account/visits',
        element: (
          <Suspense fallback={<PageLoading />}>
            <AccountVisitsPage />
          </Suspense>
        ),
      },
      {
        path: 'reset-password',
        element: (
          <Suspense fallback={<PageLoading />}>
            <ResetPasswordPage />
          </Suspense>
        ),
      },
      // 404
      {
        path: '*',
        element: (
          <Suspense fallback={<PageLoading />}>
            <NotFoundPage />
          </Suspense>
        ),
      },
    ],
  },
]);

export default function App() {
  return (
    <HelmetProvider>
      <RouterProvider router={router} />
    </HelmetProvider>
  );
}
