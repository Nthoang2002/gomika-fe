import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { SessionProvider, useSession } from "./session";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { BusinessSelectPage } from "./pages/BusinessSelectPage";
import { AcceptInvitationPage } from "./pages/AcceptInvitationPage";
import { AppLayout } from "./pages/AppLayout";
import { OverviewPage } from "./pages/OverviewPage";
import { BusinessProfilePage } from "./pages/BusinessProfilePage";
import { OrderPrintPage } from "./pages/OrderPrintPage";
import { MembersPage } from "./pages/MembersPage";
import { RolesPage } from "./pages/RolesPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { ProductsPage, CategoriesPage } from "./pages/ProductsPage";
import { ProductDetailPage } from "./pages/ProductDetailPage";
import { BundleDetailPage, BundlesPage } from "./pages/BundlesPage";
import { LandingPage } from "./pages/LandingPage";
import { DepartmentDetailPage, DepartmentsPage } from "./pages/DepartmentPages";
import { WarehousesPage } from "./pages/WarehousesPage";
import { OpeningStockIndexPage, OpeningStockPage } from "./pages/OpeningStockPage";
import { AdjustmentsPage, SkuStockPage, StockPage } from "./pages/StockPages";
import { SuppliersPage } from "./pages/PurchasingPages";
import { ReceiptFormPage, ReceiptPage, ReceiptsPage } from "./pages/ReceiptPages";
import { StockCountPage, StockCountsPage } from "./pages/StockCountPages";
import { OrderDetailPage, OrderFormPage, OrdersPage } from "./pages/OrderPages";
import { CustomerDetailPage, CustomersPage, IssuesPage } from "./pages/CustomerChannelIssuePages";
import { ChannelConnectPage, ChannelDetailPage, ChannelsPage, SyncMonitorPage } from "./pages/ChannelPages";
import { ChannelProductPullPage, ProductImportPage } from "./pages/ProductImportPages";
import { ProductLinkPage } from "./pages/ProductLinkPage";
import { CostsPage, PaymentsPage, ReportsPage, SettlementPage } from "./pages/FinancePages";
import { WebsitePage } from "./pages/WebsitePage";
import { DevSportRoutes, DsLogin } from "./devsport/routes";
import { DEVSPORT_ADMIN_PREVIEW } from "./devsport/flag";

function RequireLogin({ children, to = "/login" }: { children: ReactNode; to?: string }) {
  const { me, loading } = useSession();
  const location = useLocation();
  if (loading) return <div className="center muted">Đang tải…</div>;
  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`${to}?next=${next}`} replace />;
  }
  return <>{children}</>;
}

function RequireBusiness({ children }: { children: ReactNode }) {
  const { business } = useSession();
  if (!business) return <Navigate to="/businesses" replace />;
  return <>{children}</>;
}

function Routed() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        path="/invitations/accept"
        element={
          <RequireLogin>
            <AcceptInvitationPage />
          </RequireLogin>
        }
      />
      <Route
        path="/businesses"
        element={
          <RequireLogin>
            <BusinessSelectPage />
          </RequireLogin>
        }
      />
      <Route
        path="/app/orders/print"
        element={
          <RequireLogin>
            <RequireBusiness>
              <OrderPrintPage />
            </RequireBusiness>
          </RequireLogin>
        }
      />
      <Route
        path="/app"
        element={
          <RequireLogin>
            <RequireBusiness>
              <AppLayout />
            </RequireBusiness>
          </RequireLogin>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="business" element={<BusinessProfilePage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="departments/:departmentId" element={<DepartmentDetailPage />} />
        <Route path="audit" element={<AuditLogPage />} />
        <Route path="warehouses" element={<WarehousesPage />} />
        <Route path="warehouses/:warehouseId/opening-stock" element={<OpeningStockPage />} />
        <Route path="opening-stock" element={<OpeningStockIndexPage />} />
        <Route path="channels" element={<ChannelsPage />} />
        <Route path="channels/connect" element={<ChannelConnectPage />} />
        <Route path="channels/:channelId" element={<ChannelDetailPage />} />
        <Route path="sync" element={<SyncMonitorPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/import" element={<ProductImportPage />} />
        <Route path="products/from-channel" element={<ChannelProductPullPage />} />
        <Route path="products/:productId" element={<ProductDetailPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="product-links" element={<ProductLinkPage />} />
        <Route path="bundles" element={<BundlesPage />} />
        <Route path="bundles/:bundleId" element={<BundleDetailPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="stock" element={<StockPage />} />
        <Route path="stock/:skuId" element={<SkuStockPage />} />
        <Route path="adjustments" element={<AdjustmentsPage />} />
        <Route path="purchase-receipts" element={<ReceiptsPage />} />
        <Route path="purchase-receipts/:receiptId" element={<ReceiptPage />} />
        <Route path="purchase-receipts/:receiptId/edit" element={<ReceiptFormPage />} />
        <Route path="stock-counts" element={<StockCountsPage />} />
        <Route path="stock-counts/:countId" element={<StockCountPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/new" element={<OrderFormPage />} />
        <Route path="orders/:orderId" element={<OrderDetailPage />} />
        <Route path="orders/:orderId/edit" element={<OrderFormPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:customerId" element={<CustomerDetailPage />} />
        <Route path="issues" element={<IssuesPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="website" element={<WebsitePage />} />
        <Route path="settlements" element={<SettlementPage />} />
        <Route path="costs" element={<CostsPage />} />
        <Route path="reports" element={<ReportsPage />} />
      </Route>
      {DEVSPORT_ADMIN_PREVIEW && (
        <>
          <Route path="/devsport/login" element={<DsLogin />} />
          <Route
            path="/devsport/*"
            element={
              <RequireLogin to="/devsport/login">
                <RequireBusiness>
                  <DevSportRoutes />
                </RequireBusiness>
              </RequireLogin>
            }
          />
        </>
      )}
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <SessionProvider>
      <Routed />
    </SessionProvider>
  );
}
