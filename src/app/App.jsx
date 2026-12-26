import { lazy, Suspense } from 'react';
import { unstable_HistoryRouter as HistoryRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { history, PageCommitted } from './router/smoothHistory';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider } from './providers/AuthProvider';
import { AuthModalProvider } from './providers/AuthModalProvider';
import { RealtimeProvider } from './providers/RealtimeProvider';
import { ProtectedRoute, AdminRoute, AdminRedirect } from './router/index';
import { loadProductPage } from '../features/discover/preload';
import { AppLayout } from './layout/AppLayout';
import { ToastContainer } from '../shared/components/Toast';
import { AppShellSkeleton } from '../shared/ui';

const page = (loader) => lazy(loader);

// Discover
const HomePage = page(() => import('../features/discover/pages/HomePage'));
const BrowsePage = page(() => import('../features/discover/pages/BrowsePage'));
const ProductPage = page(loadProductPage);
const ProfilePage = page(() => import('../features/discover/pages/ProfilePage'));
const TermsPage = page(() => import('../features/legal/TermsPage'));
const PrivacyPage = page(() => import('../features/legal/PrivacyPage'));
const FavoritesPage = page(() => import('../features/discover/pages/FavoritesPage'));
// Selling & account
const ListingFormPage = page(() => import('../features/selling/pages/ListingFormPage'));
const MyShopPage = page(() => import('../features/selling/pages/MyShopPage'));
const SellerSetupPage = page(() => import('../features/selling/pages/SellerSetupPage'));
const WelcomePage = page(() => import('../features/account/pages/WelcomePage'));
const SettingsPage = page(() => import('../features/account/pages/SettingsPage'));
const StandingPage = page(() => import('../features/account/pages/StandingPage'));
const LoginLinkPage = page(() => import('../features/auth/pages/LoginLinkPage'));
const ListingCheckPage = page(() => import('../features/selling/pages/ListingCheckPage'));
// Buying & orders
const CartPage = page(() => import('../features/checkout/pages/CartPage'));
const CheckoutPage = page(() => import('../features/checkout/pages/CheckoutPage'));
const PaymentPage = page(() => import('../features/checkout/pages/PaymentPage'));
const PaymentReturnPage = page(() => import('../features/checkout/pages/PaymentReturnPage'));
const OrdersPage = page(() => import('../features/orders/pages/OrdersPage'));
const OrderDetailPage = page(() => import('../features/orders/pages/OrderDetailPage'));
const LabelPage = page(() => import('../features/orders/pages/LabelPage'));
// Offers, cases, wallet, notifications
const OffersPage = page(() => import('../features/offers/pages/OffersPage'));
const OfferPage = page(() => import('../features/offers/pages/OfferPage'));
const CasesPage = page(() => import('../features/cases/pages/CasesPage'));
const CasePage = page(() => import('../features/cases/pages/CasePage'));
const WalletPage = page(() => import('../features/wallet/pages/WalletPage'));
const NotificationsPage = page(() => import('../features/notifications/pages/NotificationsPage'));
// Superadmin
const AdminLayout = page(() => import('../features/admin/pages/AdminLayout'));
const AdminDashboardPage = page(() => import('../features/admin/pages/AdminDashboardPage'));
const AdminCasesPage = page(() => import('../features/admin/pages/AdminCasesPage'));
const AdminCasePage = page(() => import('../features/admin/pages/AdminCasePage'));
const AdminWithdrawalsPage = page(() => import('../features/admin/pages/AdminWithdrawalsPage'));
const AdminListingsPage = page(() => import('../features/admin/pages/AdminListingsPage'));
const AdminUsersPage = page(() => import('../features/admin/pages/AdminUsersPage'));
const AdminReactivationsPage = page(() => import('../features/admin/pages/AdminReactivationsPage'));
const AdminUserPage = page(() => import('../features/admin/pages/AdminUserPage'));
const AdminOrdersPage = page(() => import('../features/admin/pages/AdminOrdersPage'));
const AdminOrderPage = page(() => import('../features/admin/pages/AdminOrderPage'));
const AdminTransactionsPage = page(() => import('../features/admin/pages/AdminTransactionsPage'));
const AdminSettingsPage = page(() => import('../features/admin/pages/AdminSettingsPage'));
const AdminCategoriesPage = page(() => import('../features/admin/pages/AdminCategoriesPage'));
// Owner Signature (admin runs @spillthebill with the seller pages)
const OwnerOverviewPage = page(() => import('../features/owner/OwnerOverviewPage'));
const OwnerSetupPage = page(() => import('../features/owner/OwnerSetupPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 20_000 },
  },
});

function LegacyProductRedirect() {
  const { id } = useParams();
  return <Navigate to={`/p/${id}`} replace />;
}

export function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <HistoryRouter history={history} future={{ v7_startTransition: true }}>
          <AuthProvider>
            <RealtimeProvider>
              <AuthModalProvider>
                <ToastContainer />
                <Suspense fallback={<AppShellSkeleton />}>
                  <Routes>
                    {/* Print-only, no chrome */}
                    <Route element={<AdminRedirect />}>
                      <Route element={<ProtectedRoute />}>
                        <Route path="/sales/:id/label" element={<LabelPage />} />
                      </Route>
                    </Route>
                    <Route element={<AdminRoute />}>
                      <Route path="/admin/owner/sales/:id/label" element={<LabelPage />} />
                    </Route>

                    <Route element={<AdminRedirect />}>
                      <Route element={<AppLayout />}>
                        {/* Public */}
                        <Route path="/" element={<HomePage />} />
                        <Route path="/terms" element={<TermsPage />} />
                        <Route path="/privacy" element={<PrivacyPage />} />
                        <Route path="/login/link" element={<LoginLinkPage />} />
                        <Route path="/listings/check" element={<ListingCheckPage />} />
                        <Route path="/browse" element={<BrowsePage />} />
                        <Route path="/c/:slug" element={<BrowsePage />} />
                        <Route path="/p/:slug" element={<ProductPage />} />
                        <Route path="/u/:username" element={<ProfilePage />} />
                        <Route path="/products/:id" element={<LegacyProductRedirect />} />
                        <Route path="/home" element={<Navigate to="/" replace />} />

                        {/* Signed in */}
                        <Route element={<ProtectedRoute />}>
                          <Route path="/welcome" element={<WelcomePage />} />
                          <Route path="/settings" element={<SettingsPage />} />
                          <Route path="/settings/:tab" element={<SettingsPage />} />
                          <Route path="/account/standing" element={<StandingPage />} />
                          <Route path="/favorites" element={<FavoritesPage />} />
                          <Route path="/sell" element={<MyShopPage />} />
                          <Route path="/sell/setup" element={<SellerSetupPage />} />
                          <Route path="/sell/new" element={<ListingFormPage />} />
                          <Route path="/sell/:id/edit" element={<ListingFormPage />} />
                          <Route path="/cart" element={<CartPage />} />
                          <Route path="/checkout" element={<CheckoutPage />} />
                          <Route path="/checkout/:id" element={<PaymentPage />} />
                          {/* Midtrans redirect URLs (Finish / Unfinish / Error). */}
                          <Route path="/payment/success" element={<PaymentReturnPage result="success" />} />
                          <Route path="/payment/pending" element={<PaymentReturnPage result="pending" />} />
                          <Route path="/payment/failed" element={<PaymentReturnPage result="failed" />} />
                          <Route path="/orders" element={<OrdersPage role="buying" />} />
                          <Route path="/orders/:id" element={<OrderDetailPage role="buying" />} />
                          <Route path="/sales" element={<OrdersPage role="selling" />} />
                          <Route path="/sales/:id" element={<OrderDetailPage role="selling" />} />
                          <Route path="/offers" element={<OffersPage />} />
                          <Route path="/offers/:id" element={<OfferPage />} />
                          <Route path="/cases" element={<CasesPage />} />
                          <Route path="/cases/:id" element={<CasePage />} />
                          <Route path="/wallet" element={<WalletPage />} />
                          <Route path="/notifications" element={<NotificationsPage />} />
                          <Route path="/profile" element={<Navigate to="/settings" replace />} />
                        </Route>
                      </Route>
                    </Route>

                    {/* Superadmin */}
                    <Route element={<AdminRoute />}>
                      <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<AdminDashboardPage />} />
                        <Route path="dashboard" element={<Navigate to="/admin" replace />} />
                        <Route path="cases" element={<AdminCasesPage />} />
                        <Route path="cases/:id" element={<AdminCasePage />} />
                        <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
                        <Route path="listings" element={<AdminListingsPage />} />
                        <Route path="users" element={<AdminUsersPage />} />
                        <Route path="users/:id" element={<AdminUserPage />} />
                        <Route path="reactivations" element={<AdminReactivationsPage />} />
                        <Route path="orders" element={<AdminOrdersPage />} />
                        <Route path="orders/:id" element={<AdminOrderPage />} />
                        <Route path="transactions" element={<AdminTransactionsPage />} />
                        <Route path="settings" element={<AdminSettingsPage />} />
                        <Route path="categories" element={<AdminCategoriesPage />} />
                        <Route path="notifications" element={<NotificationsPage />} />
                        <Route path="owner" element={<OwnerOverviewPage />} />
                        <Route path="owner/sell" element={<MyShopPage />} />
                        <Route path="owner/sell/setup" element={<OwnerSetupPage />} />
                        <Route path="owner/sell/new" element={<ListingFormPage />} />
                        <Route path="owner/sell/:id/edit" element={<ListingFormPage />} />
                        <Route path="owner/sales" element={<OrdersPage role="selling" />} />
                        <Route path="owner/sales/:id" element={<OrderDetailPage role="selling" />} />
                        <Route path="owner/offers" element={<OffersPage />} />
                        <Route path="owner/offers/:id" element={<OfferPage />} />
                        <Route path="owner/*" element={<Navigate to="/admin/owner" replace />} />
                      </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                  <PageCommitted />
                </Suspense>
              </AuthModalProvider>
            </RealtimeProvider>
          </AuthProvider>
        </HistoryRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
