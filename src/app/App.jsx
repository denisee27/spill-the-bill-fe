import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider } from './providers/AuthProvider';
import { AuthModalProvider } from './providers/AuthModalProvider';
import { RealtimeProvider } from './providers/RealtimeProvider';
import { ProtectedRoute, AdminRoute, AdminRedirect } from './router/index';
import { AppLayout } from './layout/AppLayout';
import { ToastContainer } from '../shared/components/Toast';
import { AppShellSkeleton } from '../shared/ui';

const page = (loader) => lazy(loader);

// Discover
const HomePage = page(() => import('../features/discover/pages/HomePage'));
const BrowsePage = page(() => import('../features/discover/pages/BrowsePage'));
const ProductPage = page(() => import('../features/discover/pages/ProductPage'));
const ProfilePage = page(() => import('../features/discover/pages/ProfilePage'));
const FavoritesPage = page(() => import('../features/discover/pages/FavoritesPage'));
// Selling & account
const ListingFormPage = page(() => import('../features/selling/pages/ListingFormPage'));
const MyShopPage = page(() => import('../features/selling/pages/MyShopPage'));
const SellerSetupPage = page(() => import('../features/selling/pages/SellerSetupPage'));
const WelcomePage = page(() => import('../features/account/pages/WelcomePage'));
const SettingsPage = page(() => import('../features/account/pages/SettingsPage'));
// Buying & orders
const CartPage = page(() => import('../features/checkout/pages/CartPage'));
const CheckoutPage = page(() => import('../features/checkout/pages/CheckoutPage'));
const PaymentPage = page(() => import('../features/checkout/pages/PaymentPage'));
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
const AdminUserPage = page(() => import('../features/admin/pages/AdminUserPage'));
const AdminOrdersPage = page(() => import('../features/admin/pages/AdminOrdersPage'));
const AdminOrderPage = page(() => import('../features/admin/pages/AdminOrderPage'));
const AdminTransactionsPage = page(() => import('../features/admin/pages/AdminTransactionsPage'));
const AdminSettingsPage = page(() => import('../features/admin/pages/AdminSettingsPage'));
const AdminCategoriesPage = page(() => import('../features/admin/pages/AdminCategoriesPage'));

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
        <BrowserRouter future={{ v7_startTransition: true }}>
          <AuthProvider>
            <RealtimeProvider>
              <AuthModalProvider>
                <ToastContainer />
                <Suspense fallback={<AppShellSkeleton />}>
                  <Routes>
                    {/* Print-only, no chrome */}
                    <Route element={<ProtectedRoute />}>
                      <Route path="/sales/:id/label" element={<LabelPage />} />
                    </Route>

                    <Route element={<AdminRedirect />}>
                      <Route element={<AppLayout />}>
                        {/* Public */}
                        <Route path="/" element={<HomePage />} />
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
                          <Route path="/favorites" element={<FavoritesPage />} />
                          <Route path="/sell" element={<MyShopPage />} />
                          <Route path="/sell/setup" element={<SellerSetupPage />} />
                          <Route path="/sell/new" element={<ListingFormPage />} />
                          <Route path="/sell/:id/edit" element={<ListingFormPage />} />
                          <Route path="/cart" element={<CartPage />} />
                          <Route path="/checkout" element={<CheckoutPage />} />
                          <Route path="/checkout/:id" element={<PaymentPage />} />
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
                        <Route path="orders" element={<AdminOrdersPage />} />
                        <Route path="orders/:id" element={<AdminOrderPage />} />
                        <Route path="transactions" element={<AdminTransactionsPage />} />
                        <Route path="settings" element={<AdminSettingsPage />} />
                        <Route path="categories" element={<AdminCategoriesPage />} />
                      </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </AuthModalProvider>
            </RealtimeProvider>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
