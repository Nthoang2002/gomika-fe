import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { ChannelType, OrderSummary, Page } from "../types";
import {
  Alert,
  Badge,
  BASE,
  ChannelBadge,
  comingSoon,
  Empty,
  Modal,
  money,
  PageHead,
  PAYMENT_METHOD,
  PreviewBanner,
  query,
  Segmented,
  StatCard,
  useAction,
  useLoad,
} from "../ui";
import { OverviewPage } from "./OverviewPage";

/** Screens 69–75 · Tiền & báo cáo. */
const MARKETPLACE: ChannelType[] = ["SHOPEE", "TIKTOK_SHOP"];
const platformCollects = (o: OrderSummary) => MARKETPLACE.includes(o.channelType);

/** Screens 69–70 · Thanh toán khách: what customers owe on orders the shop collects itself. Real data. */
export function PaymentsPage() {
  const { can } = useSession();
  const canMark = can("ORDER_MANUAL_MANAGE");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const list = useLoad(() => api.get<Page<OrderSummary>>(`${BASE}/orders${query({ q: search, size: 100 })}`), [search]);
  const [marking, setMarking] = useState<OrderSummary | null>(null);
  const { message, busy, run } = useAction();

  const orders = (list.data?.items ?? []).filter((o) => o.status !== "CANCELLED");
  const own = orders.filter((o) => !platformCollects(o));
  const owed = own.filter((o) => o.paymentStatus !== "PAID").reduce((t, o) => t + o.total, 0);
  const paid = own.filter((o) => o.paymentStatus === "PAID").reduce((t, o) => t + o.total, 0);
  const waiting = own.filter((o) => o.paymentStatus !== "PAID" && o.paymentMethod === "BANK_TRANSFER").length;

  async function markPaid(order: OrderSummary) {
    const ok = await run(() => api.post(`${BASE}/orders/${order.orderId}/payment`, { paymentStatus: "PAID" }), `Đã ghi nhận ${order.code} đã thu tiền.`);
    if (ok) {
      setMarking(null);
      await list.reload();
    }
  }

  return (
    <div>
      <PageHead title="Thanh toán khách" sub="Tiền khách trả cho đơn shop tự thu. Đơn sàn do sàn thu hộ và trả qua quyết toán." />
      <Alert message={message} />
      {list.error && <div className="alert error">{list.error}</div>}
      <div className="stats">
        <StatCard label="Phải thu (đơn shop tự thu)" value={money(owed)} />
        <StatCard label="Đã thu" value={money(paid)} tone="green" />
        <StatCard label="Chờ xác nhận chuyển khoản" value={waiting} tone="amber" />
        <StatCard label="Đơn sàn thu hộ" value={orders.length - own.length} />
      </div>
      <section className="card flush striped-list">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
        >
          <input className="grow" value={q} placeholder="Mã đơn, người nhận" aria-label="Tìm đơn" onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data && orders.length === 0 ? (
          <Empty>Chưa có đơn nào.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Đơn</th>
                <th>Kênh</th>
                <th>Phương thức</th>
                <th className="num">Khách phải trả</th>
                <th>Trạng thái thu</th>
                <th>Bằng chứng</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {orders.map((o, index) => (
                <tr key={o.orderId}>
                  <td className="muted">{index + 1}</td>
                  <td>
                    <Link className="strong" style={{ whiteSpace: "nowrap" }} to={`/app/orders/${o.orderId}`}>
                      {o.code}
                    </Link>
                    <div className="sub">{o.customerName ?? "—"}</div>
                  </td>
                  <td>
                    <ChannelBadge type={o.channelType} />
                  </td>
                  <td>{PAYMENT_METHOD[o.paymentMethod]}</td>
                  <td className="num strong">{money(o.total)}</td>
                  <td>
                    {platformCollects(o) ? (
                      <Badge>Sàn thu hộ</Badge>
                    ) : o.paymentStatus === "PAID" ? (
                      <Badge tone="green">Đã thu</Badge>
                    ) : o.paymentStatus === "DEPOSIT_RECEIVED" ? (
                      <Badge tone="teal">Đã nhận cọc</Badge>
                    ) : (
                      <Badge tone="amber">{o.paymentMethod === "COD" ? "Chưa thu (COD)" : "Chưa thu"}</Badge>
                    )}
                  </td>
                  <td className="muted">{platformCollects(o) ? <Link to="/app/settlements">Xem quyết toán</Link> : "—"}</td>
                  <td className="actions">
                    {canMark && !platformCollects(o) && o.paymentStatus !== "PAID" && (
                      <button className="link" onClick={() => setMarking(o)}>
                        Xác nhận đã thu
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {list.data && <div className="table-foot">{orders.length} đơn gần nhất</div>}
      </section>
      {marking && <ConfirmPaidModal order={marking} busy={busy} onClose={() => setMarking(null)} onConfirm={() => void markPaid(marking)} />}
    </div>
  );
}

/** Screen 70 · Xác nhận đã nhận tiền. */
function ConfirmPaidModal({ order, busy, onClose, onConfirm }: { order: OrderSummary; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  const [reference, setReference] = useState("");
  const transfer = order.paymentMethod === "BANK_TRANSFER";
  function submit(event: FormEvent) {
    event.preventDefault();
    onConfirm();
  }
  return (
    <Modal
      title={`Xác nhận đã nhận tiền · ${order.code}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="paid-form" disabled={busy}>
            Đánh dấu Đã thu
          </button>
        </>
      }
    >
      <form id="paid-form" onSubmit={submit}>
        <p className="muted">
          Chỉ xác nhận khi đã thấy {money(order.total)} về tài khoản của shop{order.paymentMethod === "COD" ? " (đơn vị vận chuyển đã trả COD)" : ""}.
        </p>
        {transfer && (
          <label>
            Mã giao dịch ngân hàng
            <input value={reference} placeholder="VCB …" onChange={(e) => setReference(e.target.value)} />
            <span className="hint">Lưu mã giao dịch làm bằng chứng: tính năng đang phát triển, hiện chỉ ghi nhận trạng thái Đã thu.</span>
          </label>
        )}
      </form>
    </Modal>
  );
}

type SettleTab = "orders" | "diff" | "batches" | "debt";

/** Screen 71 · Quyết toán & đối soát (marketplace payouts). */
export function SettlementPage() {
  const [tab, setTab] = useState<SettleTab>("orders");
  return (
    <div>
      <PageHead title="Quyết toán & đối soát" sub="So tiền sàn trả với số dự kiến nhận của từng đơn.">
        <button onClick={() => comingSoon("Nhập file quyết toán")}>Nhập file quyết toán</button>
      </PageHead>
      <PreviewBanner>Đối soát cần dữ liệu quyết toán từ Shopee, TikTok Shop (kết nối hoặc file), phần này đang phát triển.</PreviewBanner>
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "orders", label: "Đối soát theo đơn", count: 0 },
          { key: "diff", label: "Chênh lệch cần xử lý", count: 0 },
          { key: "batches", label: "Lô quyết toán", count: 0 },
          { key: "debt", label: "Công nợ sàn", count: 0 },
        ]}
      />
      <div className="stats" style={{ marginTop: 16 }}>
        <StatCard label="Dự kiến nhận" value="—" />
        <StatCard label="Sàn đã quyết toán" value="—" />
        <StatCard label="Đơn lệch" value={0} />
        <StatCard label="Chưa về" value={0} />
      </div>
      <section className="card flush striped-list">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th>Đơn</th>
              <th>Lô</th>
              <th className="num">Doanh thu sàn ghi nhận</th>
              <th className="num">Phí cố định</th>
              <th className="num">Phí dịch vụ</th>
              <th className="num">Ship shop chịu</th>
              <th className="num">Dự kiến nhận</th>
              <th className="num">Thực nhận</th>
              <th>Kết quả</th>
            </tr>
          </thead>
        </table>
        <Empty>Chưa có dữ liệu quyết toán.</Empty>
      </section>
    </div>
  );
}

type CostTab = "operating" | "ads" | "categories";
const DEFAULT_CATEGORIES = ["Quảng cáo sàn", "Hạ tầng (VPS, tên miền)", "Bao bì đóng gói", "Lương nhân viên", "Vận chuyển shop chịu"];

/** Screens 72–74 · Chi phí & quảng cáo, Thêm chi phí, Thêm loại chi phí. */
export function CostsPage() {
  const [tab, setTab] = useState<CostTab>("operating");
  const [adding, setAdding] = useState<"cost" | "category" | null>(null);
  return (
    <div>
      <PageHead title="Chi phí & quảng cáo" sub="Ghi chi phí vận hành và quảng cáo để tính lợi nhuận.">
        <button onClick={() => setAdding("category")}>+ Loại chi phí</button>
        <button className="primary" onClick={() => setAdding("cost")}>
          + Thêm chi phí
        </button>
      </PageHead>
      <PreviewBanner>Lưu chi phí và nhập chi phí quảng cáo từ sàn đang phát triển.</PreviewBanner>
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "operating", label: "Chi phí vận hành", count: 0 },
          { key: "ads", label: "Quảng cáo", count: 0 },
          { key: "categories", label: "Danh mục chi phí", count: DEFAULT_CATEGORIES.length },
        ]}
      />
      <div className="stats" style={{ marginTop: 16 }}>
        <StatCard label="Chi phí kỳ này" value={money(0)} />
        <StatCard label="Chi phí chung" value={money(0)} />
        <StatCard label="Chi tiêu quảng cáo" value={money(0)} />
        <StatCard label="Khoản chi" value={0} />
      </div>
      <section className="card flush striped-list">
        {tab === "categories" ? (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Danh mục</th>
                <th>Loại</th>
              </tr>
            </thead>
            <tbody>
              {DEFAULT_CATEGORIES.map((c, index) => (
                <tr key={c}>
                  <td className="muted">{index + 1}</td>
                  <td className="strong">{c}</td>
                  <td>{c === "Quảng cáo sàn" ? "Quảng cáo" : "Vận hành"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th style={{ width: 48 }}>STT</th>
                  <th>Mã</th>
                  <th>Danh mục</th>
                  <th>Kỳ phát sinh</th>
                  <th>Gắn với</th>
                  <th className="num">Số tiền</th>
                  <th>Nguồn</th>
                  <th>Ghi lúc</th>
                </tr>
              </thead>
            </table>
            <Empty>{tab === "ads" ? "Chưa có chi phí quảng cáo." : "Chưa có khoản chi nào."}</Empty>
          </>
        )}
      </section>
      {adding === "cost" && <AddCostModal onClose={() => setAdding(null)} />}
      {adding === "category" && <AddCategoryModal onClose={() => setAdding(null)} />}
    </div>
  );
}

function AddCostModal({ onClose }: { onClose: () => void }) {
  const month = new Date().toISOString().slice(0, 7);
  function submit(event: FormEvent) {
    event.preventDefault();
    comingSoon("Lưu khoản chi");
    onClose();
  }
  return (
    <Modal
      title="Thêm khoản chi"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="cost-form">
            Lưu khoản chi
          </button>
        </>
      }
    >
      <form id="cost-form" className="form-grid" onSubmit={submit}>
        <label>
          Danh mục *
          <select required defaultValue={DEFAULT_CATEGORIES[2]}>
            {DEFAULT_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Kỳ phát sinh *
          <input type="month" required defaultValue={month} />
        </label>
        <label>
          Gắn với
          <select defaultValue="">
            <option value="">Chi phí chung</option>
            <option>Shopee</option>
            <option>TikTok Shop</option>
            <option>Website</option>
          </select>
        </label>
        <label>
          Số tiền (đồng) *
          <input type="number" min={1} required inputMode="numeric" />
        </label>
      </form>
    </Modal>
  );
}

function AddCategoryModal({ onClose }: { onClose: () => void }) {
  function submit(event: FormEvent) {
    event.preventDefault();
    comingSoon("Thêm loại chi phí");
    onClose();
  }
  return (
    <Modal
      title="Thêm loại chi phí"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="category-form">
            Lưu
          </button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit}>
        <label>
          Tên loại chi phí *
          <input required maxLength={100} placeholder="Ví dụ: Thuê kho" />
        </label>
        <label>
          Nhóm
          <select defaultValue="operating">
            <option value="operating">Vận hành</option>
            <option value="ads">Quảng cáo</option>
          </select>
        </label>
      </form>
    </Modal>
  );
}

type ReportTab = "overview" | "month" | "sku" | "stock-value" | "cashflow" | "closed" | "glossary";

/** Screen 75 · Báo cáo. "Tổng quan bán hàng" is the live dashboard; the other reports are being built. */
export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>("overview");
  const tabs = (
    <Segmented
      value={tab}
      onChange={setTab}
      items={[
        { key: "overview", label: "Tổng quan bán hàng" },
        { key: "month", label: "Tháng này · tạm tính" },
        { key: "sku", label: "Theo SKU" },
        { key: "stock-value", label: "Giá trị tồn kho" },
        { key: "cashflow", label: "Dòng tiền" },
        { key: "closed", label: "Bản chốt" },
        { key: "glossary", label: "Từ điển chỉ số" },
      ]}
    />
  );
  if (tab === "overview") return <OverviewPage title="Báo cáo" tabs={<div className="report-tabs">{tabs}</div>} />;
  return (
    <div>
      <PageHead title="Báo cáo" />
      <div className="report-tabs">{tabs}</div>
      <section className="card flush">
        <Empty>Báo cáo này: tính năng đang phát triển.</Empty>
      </section>
    </div>
  );
}
