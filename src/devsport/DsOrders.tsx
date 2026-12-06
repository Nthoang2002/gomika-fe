import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { errorMessage, useSession } from "../session";
import type { Order, OrderStatus, OrderSummary, PaymentKind } from "../types";
import { BASE, CARRIERS, dateTime, money, PAYMENT_CHANNEL, PAYMENT_SHORT, shortDateTime, useAction, useLoad } from "../ui";
import { PaymentModal } from "../pages/PaymentModal";
import { Drawer, Head, Loading, loadOrders, Msg, needsRefund, NoWebsite, Pages, payment, Pill, processing, Stat, useWebsite } from "./kit";

type Filter = "" | "pending" | "awaiting" | "shipping" | "done" | "cancelled" | "refund";

const FILTERS: { key: Filter; label: string; test: (o: OrderSummary) => boolean }[] = [
  { key: "", label: "Tất cả trạng thái", test: () => true },
  { key: "pending", label: "Chờ xử lý", test: (o) => o.status === "PENDING" },
  { key: "awaiting", label: "Chờ thanh toán / đối soát", test: (o) => awaiting(o) },
  { key: "shipping", label: "Đang giao", test: (o) => o.status === "SHIPPING" },
  { key: "done", label: "Đã giao / hoàn tất", test: (o) => o.status === "DELIVERED" || o.status === "COMPLETED" },
  { key: "cancelled", label: "Đã hủy / hoàn", test: (o) => o.status === "CANCELLED" || o.status === "RETURNING" || o.status === "RETURNED" },
  { key: "refund", label: "Chờ hoàn tiền", test: (o) => needsRefund(o) },
];

/** Money the shop still has to see: bank transfers not received yet, COD delivered but not settled. */
function awaiting(o: OrderSummary) {
  if (o.status === "CANCELLED" || o.status === "RETURNED" || o.status === "RETURNING") return false;
  if (o.paymentStatus === "PAID") return false;
  return o.paymentMethod === "BANK_TRANSFER" || o.status === "DELIVERED" || o.status === "COMPLETED";
}

/** 09 · Đơn hàng (website channel) and 10 · Chi tiết đơn hàng as a drawer. */
export function DsOrders() {
  const site = useWebsite();
  const [params, setParams] = useSearchParams();
  const openId = params.get("order");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("");
  const [page, setPage] = useState(0);
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const channelId = site.data?.channelAccountId ?? null;

  useEffect(() => {
    if (!channelId) return;
    let live = true;
    loadOrders({ channelAccountId: channelId })
      .then((list) => live && setOrders(list))
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [channelId, version]);

  const shown = useMemo(() => {
    const test = FILTERS.find((f) => f.key === filter)!.test;
    const text = search.toLowerCase();
    return (orders ?? []).filter(
      (o) => test(o) && (!text || [o.code, o.customerName, o.customerPhone, o.trackingCode].some((v) => v?.toLowerCase().includes(text))),
    );
  }, [orders, filter, search]);
  const totalPages = Math.max(1, Math.ceil(shown.length / 20));
  const rows = shown.slice(page * 20, page * 20 + 20);
  const count = (key: Filter) => (orders ?? []).filter(FILTERS.find((f) => f.key === key)!.test).length;

  function open(id: string | null) {
    const p = new URLSearchParams(params);
    id ? p.set("order", id) : p.delete("order");
    setParams(p, { replace: !id });
  }

  return (
    <div>
      <Head crumbs={[{ label: "Đơn hàng" }]} title="Đơn hàng" sub={`Đơn khách hàng đặt trên website${site.data ? ` ${site.data.name}` : ""}. Đơn từ kênh khác xem trên Gomika.`}>
        <button type="button" onClick={() => setVersion((v) => v + 1)}>
          Làm mới
        </button>
      </Head>
      <div className="ds-stats">
        <Stat icon="clock" label="Chờ xử lý" value={orders ? count("pending") : "—"} />
        <Stat icon="wallet" tone="amber" label="Chờ thanh toán / đối soát" value={orders ? count("awaiting") : "—"} />
        <Stat icon="truck" tone="green" label="Đang giao" value={orders ? count("shipping") : "—"} />
        <Stat icon="refund" tone="red" label="Chờ hoàn tiền" value={orders ? count("refund") : "—"} />
      </div>
      {!site.loading && !site.data && <NoWebsite />}
      {(error || site.error) && <div className="ds-alert error">{error ?? site.error}</div>}
      <section className="ds-card flush">
        <form
          className="ds-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setSearch(q.trim());
          }}
        >
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã đơn, người nhận, SĐT…" aria-label="Tìm đơn" />
          <select
            value={filter}
            onChange={(e) => {
              setPage(0);
              setFilter(e.target.value as Filter);
            }}
            aria-label="Trạng thái"
          >
            {FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </form>
        {site.data && orders === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <div className="ds-empty">{site.data ? "Không có đơn phù hợp." : "Chưa có website."}</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Mã đơn</th>
                  <th>Người nhận</th>
                  <th className="num">Tổng tiền</th>
                  <th>Xử lý</th>
                  <th>Thanh toán</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o, i) => {
                  const pr = processing(o);
                  const pay = payment(o);
                  return (
                    <tr key={o.orderId}>
                      <td className="stt">{page * 20 + i + 1}</td>
                      <td>
                        <button type="button" className="link" style={{ padding: 0, minHeight: 0, fontWeight: 600 }} onClick={() => open(o.orderId)}>
                          {o.code}
                        </button>
                        <div className="sub">{shortDateTime(o.orderedAt)}</div>
                      </td>
                      <td>
                        {o.customerName ?? "—"}
                        <div className="sub">{o.customerPhone ?? ""}</div>
                      </td>
                      <td className="num strong">{money(o.total)}</td>
                      <td>
                        <Pill tone={pr.tone}>{pr.label}</Pill>
                      </td>
                      <td>
                        <Pill tone={pay.tone}>{pay.label}</Pill>
                        <div className="sub">{PAYMENT_SHORT[o.paymentMethod]}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {orders && <Pages page={page} totalPages={totalPages} total={shown.length} unit="đơn" onPage={setPage} />}
      </section>
      {openId && <OrderDrawer orderId={openId} onClose={() => open(null)} onChanged={() => setVersion((v) => v + 1)} />}
    </div>
  );
}

function address(c: Order["customer"]) {
  if (!c) return "—";
  return [c.addressLine, c.ward, c.district, c.province].filter(Boolean).join(", ") || "—";
}

const STATUS_TEXT: Record<OrderStatus, string> = {
  PENDING: "Đặt đơn",
  SHIPPING: "Bàn giao vận chuyển",
  DELIVERED: "Giao thành công",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Hủy đơn",
  RETURNING: "Đang hoàn hàng",
  RETURNED: "Đã nhận hàng hoàn",
};

function OrderDrawer({ orderId, onClose, onChanged }: { orderId: string; onClose: () => void; onChanged: () => void }) {
  const { can } = useSession();
  const order = useLoad(() => api.get<Order>(`${BASE}/orders/${orderId}`), [orderId]);
  const { message, setMessage, busy, run } = useAction();
  const [paying, setPaying] = useState<PaymentKind | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const o = order.data;
  const manage = can("ORDER_MANUAL_MANAGE");

  async function status(next: OrderStatus, text: string) {
    const ok = await run(async () => order.setData(await api.post<Order>(`${BASE}/orders/${orderId}/status`, { status: next })), text);
    if (ok) onChanged();
  }
  async function cancel(e: FormEvent) {
    e.preventDefault();
    const ok = await run(async () => order.setData(await api.post<Order>(`${BASE}/orders/${orderId}/cancel`, { reason: reason.trim() })), "Đã hủy đơn.");
    if (ok) {
      setCancelling(false);
      onChanged();
    }
  }

  const timeline = o
    ? [
        ...o.history.map((h) => ({ at: h.changedAt, text: STATUS_TEXT[h.toStatus] + (h.note ? ` · ${h.note}` : ""), by: h.changedByName })),
        ...o.payments.map((p) => ({
          at: p.receivedAt,
          text: `${p.kind === "REFUND" ? "Hoàn tiền" : "Nhận tiền"} ${money(p.amount)} · ${PAYMENT_CHANNEL[p.method]}${p.reference ? ` · ${p.reference}` : ""}`,
          by: p.recordedByName,
        })),
      ].sort((a, b) => b.at.localeCompare(a.at))
    : [];
  const due = o ? o.total - o.paidAmount : 0;
  const pr = o ? processing(o) : null;
  const pay = o ? payment(o) : null;

  return (
    <Drawer
      title={o?.code ?? "Đơn hàng"}
      sub="Đơn hàng"
      onClose={onClose}
      footer={
        o && (
          <>
            <button type="button" onClick={onClose}>
              Đóng
            </button>
            <Link to={`/app/orders/${o.orderId}`} style={{ alignSelf: "center", fontSize: 13 }}>
              Mở trên Gomika
            </Link>
            {manage && o.status === "SHIPPING" && (
              <button type="button" className="outline-blue" disabled={busy} onClick={() => void status("DELIVERED", "Đã ghi nhận giao thành công.")}>
                Đã giao thành công
              </button>
            )}
            {manage && o.status === "DELIVERED" && o.nextStatuses.includes("COMPLETED") && (
              <button type="button" className="outline-blue" disabled={busy} onClick={() => void status("COMPLETED", "Đơn đã hoàn tất.")}>
                Hoàn tất
              </button>
            )}
            {manage && due > 0 && o.status !== "CANCELLED" && o.status !== "RETURNED" && (
              <button type="button" className="outline-blue" onClick={() => setPaying("PAYMENT")}>
                Xác nhận đã nhận tiền
              </button>
            )}
            {manage && (o.status === "CANCELLED" || o.status === "RETURNED") && o.paidAmount > 0 && o.paymentStatus !== "REFUNDED" && (
              <button type="button" className="outline-red" onClick={() => setPaying("REFUND")}>
                Ghi nhận hoàn tiền
              </button>
            )}
            {manage && o.nextStatuses.includes("CANCELLED") && (
              <button type="button" className="outline-red" onClick={() => setCancelling(true)}>
                Hủy đơn
              </button>
            )}
          </>
        )
      }
    >
      {order.error && <div className="ds-alert error">{order.error}</div>}
      {!o ? (
        <Loading />
      ) : (
        <>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            {pr && <Pill tone={pr.tone}>{pr.label}</Pill>}
            {pay && <Pill tone={pay.tone}>{pay.label}</Pill>}
            <span className="muted small">· {PAYMENT_SHORT[o.paymentMethod]}</span>
          </div>
          <Msg message={message} />
          {o.cancelReason && <div className="ds-alert error" style={{ marginTop: 10 }}>Lý do hủy: {o.cancelReason}</div>}
          <div className="ds-section-title">Người nhận</div>
          <div className="ds-line" style={{ borderBottom: "none", paddingBottom: 0 }}>
            <b>{o.customer?.name ?? "—"}</b>
            {o.customer?.phone ? <a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a> : null}
          </div>
          <div className="small">{address(o.customer)}</div>
          {o.note && <div className="small muted">Ghi chú: {o.note}</div>}
          {o.carrier && (
            <div className="small muted">
              Vận chuyển: {CARRIERS[o.carrier]}
              {o.trackingCode ? ` · ${o.trackingCode}` : ""}
            </div>
          )}
          <div className="ds-section-title">Sản phẩm</div>
          {o.lines.map((l) => (
            <div className="ds-line" key={l.lineId}>
              <span>
                <b>{l.name}</b>
                <br />
                <small className="muted">
                  {l.skuCode} · {l.quantity} × {money(l.unitPrice)}
                </small>
              </span>
              <span className="num">{money(l.lineTotal)}</span>
            </div>
          ))}
          <div className="ds-line">
            <span>Tạm tính</span>
            <span>{money(o.subtotal)}</span>
          </div>
          {o.discount > 0 && (
            <div className="ds-line">
              <span>Giảm giá</span>
              <span>−{money(o.discount)}</span>
            </div>
          )}
          <div className="ds-line">
            <span>Phí vận chuyển</span>
            <span>{money(o.shippingFee)}</span>
          </div>
          <div className="ds-line total">
            <span>Tổng cộng</span>
            <span>{money(o.total)}</span>
          </div>
          <div className="ds-line">
            <span>Đã thanh toán</span>
            <span>{money(o.paidAmount)}</span>
          </div>
          <div className="ds-section-title">Lịch sử xử lý</div>
          <ul className="ds-timeline">
            {timeline.map((t, i) => (
              <li key={i}>
                {t.text}
                <small>
                  {dateTime(t.at)}
                  {t.by ? ` · ${t.by}` : ""}
                </small>
              </li>
            ))}
          </ul>
          {cancelling && (
            <form className="ds-form ds-card" style={{ marginTop: 16 }} onSubmit={cancel}>
              <label>
                <span className="lab">Lý do hủy <span className="req">*</span></span>
                <input value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={500} autoFocus placeholder="Ví dụ: khách đổi ý" />
              </label>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setCancelling(false)}>
                  Thôi
                </button>
                <button className="outline-red" disabled={busy}>
                  Xác nhận hủy
                </button>
              </div>
            </form>
          )}
        </>
      )}
      {paying && o && (
        <PaymentModal
          order={o}
          kind={paying}
          onClose={() => setPaying(null)}
          onSaved={(saved, text) => {
            order.setData(saved);
            setPaying(null);
            setMessage({ kind: "info", text });
            onChanged();
          }}
        />
      )}
    </Drawer>
  );
}
