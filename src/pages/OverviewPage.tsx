import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { OrderCounts, Page, ProductSummary, StockPage, WarehouseDetail } from "../types";
import { Badge, BASE, num, PageHead, useLoad } from "../ui";

/** Screen 01 · Trang chủ: today's numbers and the setup steps that are still open. */
export function OverviewPage() {
  const { business, can } = useSession();
  const navigate = useNavigate();
  const counts = useLoad(() => (can("ORDER_VIEW") ? api.get<OrderCounts>(`${BASE}/orders/counts`) : Promise.resolve(null)), []);
  const warehouses = useLoad(() => (can("STOCK_VIEW") ? api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`) : Promise.resolve([] as WarehouseDetail[])), []);
  const products = useLoad(() => (can("PRODUCT_VIEW") ? api.get<Page<ProductSummary>>(`${BASE}/products?size=1`) : Promise.resolve(null)), []);
  const low = useLoad(() => (can("STOCK_VIEW") ? api.get<StockPage>(`${BASE}/inventory/stock?level=LOW&status=ACTIVE&size=1`) : Promise.resolve(null)), []);
  const out = useLoad(() => (can("STOCK_VIEW") ? api.get<StockPage>(`${BASE}/inventory/stock?level=OUT_OF_STOCK&status=ACTIVE&size=1`) : Promise.resolve(null)), []);

  const byStatus = counts.data?.byStatus ?? {};
  const hasProducts = (products.data?.totalItems ?? 0) > 0;
  const openingDone = (warehouses.data ?? []).some((w) => w.openingLocked);
  const hasOrders = Object.values(byStatus).some((n) => (n ?? 0) > 0);

  const steps = [
    { done: hasProducts, title: "Thêm sản phẩm và SKU", text: "Khai báo sản phẩm, biến thể, giá bán và giá vốn.", to: "/app/products" },
    { done: openingDone, title: "Khai báo tồn đầu kỳ", text: "Đếm hàng trong kho tại một mốc rồi chốt để bắt đầu tính tồn.", to: "/app/opening-stock" },
    { done: hasOrders, title: "Tạo đơn đầu tiên", text: "Đơn từ Facebook, Zalo hay bán trực tiếp; hàng được giữ ngay.", to: "/app/orders/new" },
  ];

  const stats = [
    { label: "Đơn chờ xử lý", value: byStatus.PENDING, to: "/app/orders?status=PENDING", show: can("ORDER_VIEW") },
    { label: "Đang giao", value: byStatus.SHIPPING, to: "/app/orders?status=SHIPPING", show: can("ORDER_VIEW") },
    { label: "Đang hoàn", value: byStatus.RETURNING, to: "/app/orders?status=RETURNING", show: can("ORDER_VIEW") },
    { label: "Việc cần xử lý", value: counts.data?.openIssues, to: "/app/issues", show: can("ORDER_VIEW"), alert: true },
    { label: "SKU sắp hết", value: low.data?.totalItems, to: "/app/stock?level=LOW&status=ACTIVE", show: can("STOCK_VIEW") },
    { label: "SKU hết hàng", value: out.data?.totalItems, to: "/app/stock?level=OUT_OF_STOCK&status=ACTIVE", show: can("STOCK_VIEW"), alert: true },
  ].filter((s) => s.show);

  return (
    <div>
      <PageHead title={`Xin chào, ${business?.name}`} sub="Tổng quan hoạt động của shop">
        {can("ORDER_MANUAL_MANAGE") && (
          <button className="primary" onClick={() => navigate("/app/orders/new")}>
            + Tạo đơn
          </button>
        )}
      </PageHead>
      <div className="stats">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="stat" style={{ textDecoration: "none", color: "inherit" }}>
            <div className="label">{s.label}</div>
            <div className={`value ${s.alert && (s.value ?? 0) > 0 ? "red-text" : ""}`}>{num(s.value ?? 0)}</div>
          </Link>
        ))}
      </div>
      {steps.some((s) => !s.done) && (
        <section className="card">
          <h2>Bắt đầu với Gomika</h2>
          {steps.map((s, index) => (
            <div key={s.title} className="list-row">
              <div className="cell-main">
                <span className="avatar sm round">{s.done ? "✓" : index + 1}</span>
                <div>
                  <div className="strong">{s.title}</div>
                  <div className="muted small">{s.text}</div>
                </div>
              </div>
              {s.done ? <Badge tone="green">Xong</Badge> : <Link to={s.to}>Bắt đầu →</Link>}
            </div>
          ))}
          <div className="list-row">
            <div className="cell-main">
              <span className="avatar sm round">4</span>
              <div>
                <div className="strong">Kết nối Shopee, TikTok Shop</div>
                <div className="muted small">Đồng bộ đơn và tồn kho tự động.</div>
              </div>
            </div>
            <Badge tone="amber">Sắp có</Badge>
          </div>
        </section>
      )}
    </div>
  );
}
