import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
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

/**
 * Shows a page only to members holding at least one of `anyOf` (OWNER always passes).
 * The backend still enforces every permission; this keeps the UI from rendering forms
 * and buttons that would only fail, and stops pages without an API from looking usable.
 */
function RequirePermission({ anyOf, children }: { anyOf: string[]; children: ReactNode }) {
  const { can } = useSession();
  if (anyOf.some((permission) => can(permission))) return <>{children}</>;
  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Không có quyền truy cập</h1>
        </div>
      </div>
      <div className="alert error">Vai trò của bạn trong cửa hàng này không được mở trang này.</div>
      <p className="muted">
        Xem các quyền bạn đang có ở <Link to="/app/roles">Quyền của tôi</Link>, hoặc nhờ chủ cửa hàng cấp thêm quyền. <Link to="/app">Về Tổng quan</Link>
      </p>
    </div>
  );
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
      <Route path="/invitations/accept" element={<AcceptInvitationPage />} />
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
        <Route path="members" element={<RequirePermission anyOf={["MEMBER_INVITE","MEMBER_MANAGE"]}><MembersPage /></RequirePermission>} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="departments" element={<RequirePermission anyOf={["MEMBER_INVITE","MEMBER_MANAGE"]}><DepartmentsPage /></RequirePermission>} />
        <Route path="departments/:departmentId" element={<RequirePermission anyOf={["MEMBER_INVITE","MEMBER_MANAGE"]}><DepartmentDetailPage /></RequirePermission>} />
        <Route path="audit" element={<RequirePermission anyOf={["AUDIT_LOG_VIEW"]}><AuditLogPage /></RequirePermission>} />
        <Route path="warehouses" element={<RequirePermission anyOf={["STOCK_VIEW"]}><WarehousesPage /></RequirePermission>} />
        <Route path="warehouses/:warehouseId/opening-stock" element={<RequirePermission anyOf={["STOCK_VIEW"]}><OpeningStockPage /></RequirePermission>} />
        <Route path="opening-stock" element={<RequirePermission anyOf={["STOCK_VIEW"]}><OpeningStockIndexPage /></RequirePermission>} />
        <Route path="channels" element={<RequirePermission anyOf={["CHANNEL_VIEW"]}><ChannelsPage /></RequirePermission>} />
        <Route path="channels/connect" element={<RequirePermission anyOf={["CHANNEL_CONFIGURE"]}><ChannelConnectPage /></RequirePermission>} />
        <Route path="channels/:channelId" element={<RequirePermission anyOf={["CHANNEL_VIEW"]}><ChannelDetailPage /></RequirePermission>} />
        <Route path="sync" element={<RequirePermission anyOf={["CHANNEL_VIEW"]}><SyncMonitorPage /></RequirePermission>} />
        <Route path="products" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><ProductsPage /></RequirePermission>} />
        <Route path="products/import" element={<RequirePermission anyOf={["PRODUCT_MANAGE"]}><ProductImportPage /></RequirePermission>} />
        <Route path="products/from-channel" element={<RequirePermission anyOf={["PRODUCT_MANAGE"]}><ChannelProductPullPage /></RequirePermission>} />
        <Route path="products/:productId" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><ProductDetailPage /></RequirePermission>} />
        <Route path="categories" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><CategoriesPage /></RequirePermission>} />
        <Route path="product-links" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><ProductLinkPage /></RequirePermission>} />
        <Route path="bundles" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><BundlesPage /></RequirePermission>} />
        <Route path="bundles/:bundleId" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><BundleDetailPage /></RequirePermission>} />
        <Route path="suppliers" element={<RequirePermission anyOf={["STOCK_VIEW"]}><SuppliersPage /></RequirePermission>} />
        <Route path="stock" element={<RequirePermission anyOf={["STOCK_VIEW"]}><StockPage /></RequirePermission>} />
        <Route path="stock/:skuId" element={<RequirePermission anyOf={["STOCK_VIEW"]}><SkuStockPage /></RequirePermission>} />
        <Route path="adjustments" element={<RequirePermission anyOf={["STOCK_VIEW"]}><AdjustmentsPage /></RequirePermission>} />
        <Route path="purchase-receipts" element={<RequirePermission anyOf={["STOCK_VIEW"]}><ReceiptsPage /></RequirePermission>} />
        <Route path="purchase-receipts/:receiptId" element={<RequirePermission anyOf={["STOCK_VIEW"]}><ReceiptPage /></RequirePermission>} />
        <Route path="purchase-receipts/:receiptId/edit" element={<RequirePermission anyOf={["STOCK_ADJUST"]}><ReceiptFormPage /></RequirePermission>} />
        <Route path="stock-counts" element={<RequirePermission anyOf={["STOCK_VIEW"]}><StockCountsPage /></RequirePermission>} />
        <Route path="stock-counts/:countId" element={<RequirePermission anyOf={["STOCK_VIEW"]}><StockCountPage /></RequirePermission>} />
        <Route path="orders" element={<RequirePermission anyOf={["ORDER_VIEW"]}><OrdersPage /></RequirePermission>} />
        <Route path="orders/new" element={<RequirePermission anyOf={["ORDER_MANUAL_MANAGE"]}><OrderFormPage /></RequirePermission>} />
        <Route path="orders/:orderId" element={<RequirePermission anyOf={["ORDER_VIEW"]}><OrderDetailPage /></RequirePermission>} />
        <Route path="orders/:orderId/edit" element={<RequirePermission anyOf={["ORDER_MANUAL_MANAGE"]}><OrderFormPage /></RequirePermission>} />
        <Route path="customers" element={<RequirePermission anyOf={["ORDER_VIEW"]}><CustomersPage /></RequirePermission>} />
        <Route path="customers/:customerId" element={<RequirePermission anyOf={["ORDER_VIEW"]}><CustomerDetailPage /></RequirePermission>} />
        <Route path="issues" element={<RequirePermission anyOf={["ORDER_VIEW"]}><IssuesPage /></RequirePermission>} />
        <Route path="payments" element={<RequirePermission anyOf={["ORDER_VIEW"]}><PaymentsPage /></RequirePermission>} />
        <Route path="website" element={<RequirePermission anyOf={["PRODUCT_VIEW"]}><WebsitePage /></RequirePermission>} />
        <Route path="settlements" element={<RequirePermission anyOf={["COST_VIEW"]}><SettlementPage /></RequirePermission>} />
        <Route path="costs" element={<RequirePermission anyOf={["COST_VIEW"]}><CostsPage /></RequirePermission>} />
        <Route path="reports" element={<RequirePermission anyOf={["ORDER_VIEW"]}><ReportsPage /></RequirePermission>} />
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
