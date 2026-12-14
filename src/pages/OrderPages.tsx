import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import customerIcon from "../assets/figma/order-customer.svg";
import deliveryIcon from "../assets/figma/order-delivery.svg";
import paymentIcon from "../assets/figma/order-payment.svg";
import sourceIcon from "../assets/figma/order-source.svg";
import refreshIcon from "../assets/figma/business-refresh.svg";
import type {
  Carrier,
  Channel,
  Customer,
  IssueType,
  Order,
  OrderCounts,
  OrderStatus,
  OrderSummary,
  Page,
  PaymentMethod,
  PaymentStatus,
  Sku,
  SkuStock,
  WarehouseDetail,
  PaymentKind,
} from "../types";
import {
  Alert,
  Badge,
  BASE,
  blank,
  CARRIERS,
  CHANNEL_LABELS,
  ChannelBadge,
  Chips,
  dateTime,
  downloadCsv,
  Empty,
  initials,
  ISSUE_TYPES,
  OrderStatusBadge,
  PAYMENT_SHORT,
  Segmented,
  shortDateTime,
  StatCard,
  Modal,
  money,
  num,
  ORDER_STATUS,
  PageHead,
  Pager,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  query,
  SkuPicker,
  toLocalInput,
  useAction,
  useLoad,
} from "../ui";
import { amountOwed } from "../orderMoney";
import { PaymentHistory, PaymentModal } from "./PaymentModal";

const TABS: (OrderStatus | "")[] = ["", "PENDING", "SHIPPING", "DELIVERED", "COMPLETED", "RETURNING", "RETURNED", "CANCELLED"];

function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={status === "PAID" ? "green" : status === "DEPOSIT_RECEIVED" ? "teal" : status === "REFUNDED" ? "amber" : "gray"}>{PAYMENT_STATUS[status]}</Badge>;
}

/** UC-04.1 Danh sách đơn: stat cards, status chips, filters and the order table of the design. */
export function OrdersPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const get = (key: string) => params.get(key) ?? "";
  const status = get("status") as OrderStatus | "";
  const counts = useLoad(() => api.get<OrderCounts>(`${BASE}/orders/counts`), []);
  const channels = useLoad(() => (can("CHANNEL_VIEW") ? api.get<Channel[]>(`${BASE}/channel-accounts`) : Promise.resolve([] as Channel[])), []);
  const list = useLoad(
    () =>
      api.get<Page<OrderSummary>>(
        `${BASE}/orders${query({
          status,
          q: get("q"),
          channelAccountId: get("channel"),
          from: get("from") ? new Date(get("from")).toISOString() : null,
          to: get("to") ? new Date(new Date(get("to")).getTime() + 86400000).toISOString() : null,
          page,
          size: 30,
        })}`,
      ),
    [params.toString(), page],
  );

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setPage(0);
  }

  const by = counts.data?.byStatus ?? {};
  const total = Object.values(by).reduce((s, n) => s + (n ?? 0), 0);
  const items = list.data?.items ?? [];
  const pageSum = items.reduce((s, o) => s + o.total, 0);
  const pageCod = items.reduce((s, o) => s + o.codAmount, 0);
  const onePage = (list.data?.totalPages ?? 1) <= 1;
  const manage = can("ORDER_MANUAL_MANAGE");
  const pickedOrders = items.filter((o) => picked.has(o.orderId));
  const allPicked = items.length > 0 && pickedOrders.length === items.length;

  useEffect(() => setPicked(new Set()), [params.toString(), page]);

  function toggle(orderId: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  }

  /** Moves every picked order in `from` to `to`, one request each; reports what failed. */
  async function bulkStatus(from: OrderStatus, to: OrderStatus, label: string) {
    const targets = pickedOrders.filter((o) => o.status === from);
    if (targets.length === 0 || !window.confirm(`${label} ${targets.length} đơn?`)) return;
    setBulkBusy(true);
    setBulkMessage(null);
    const failed: string[] = [];
    for (const o of targets) {
      try {
        await api.post<Order>(`${BASE}/orders/${o.orderId}/status`, { status: to });
      } catch {
        failed.push(o.code);
      }
    }
    setBulkBusy(false);
    setPicked(new Set());
    setBulkMessage(
      failed.length
        ? { kind: "error", text: `${targets.length - failed.length}/${targets.length} đơn đã cập nhật. Lỗi: ${failed.join(", ")}` }
        : { kind: "info", text: `Đã cập nhật ${targets.length} đơn.` },
    );
    void Promise.all([list.reload(), counts.reload()]);
  }

  function exportCsv() {
    downloadCsv(`don-hang-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["Mã đơn", "Kênh", "Khách hàng", "SĐT", "Sản phẩm", "Số lượng", "Tổng tiền", "COD", "Thanh toán", "Thời gian tạo", "Trạng thái", "Vận chuyển", "Mã vận đơn"],
      ...items.map((o) => [
        o.code,
        o.channelName,
        o.customerName,
        o.customerPhone,
        o.firstItemName,
        o.itemCount,
        o.total,
        o.codAmount,
        PAYMENT_SHORT[o.paymentMethod],
        shortDateTime(o.orderedAt),
        ORDER_STATUS[o.status].label,
        o.carrier ? CARRIERS[o.carrier] : "",
        o.trackingCode,
      ]),
    ]);
  }

  return (
    <div>
      <PageHead title="Đơn hàng">
        {can("ORDER_MANUAL_MANAGE") && (
          <button className="primary" onClick={() => navigate("/app/orders/new")}>
            + Tạo đơn tay
          </button>
        )}
        <button onClick={exportCsv} disabled={items.length === 0}>
          Xuất Excel
        </button>
      </PageHead>
      <div className="stats">
        <StatCard label="Chờ xử lý" value={num(by.PENDING ?? 0)} tone="green" />
        <StatCard label="Đang giao" value={num(by.SHIPPING ?? 0)} />
        <StatCard label="Trả hàng / Hoàn" value={num(by.RETURNING ?? 0)} tone="red" />
        <StatCard
          label="Cần xử lý"
          value={
            <Link to="/app/issues" className="red-text" style={{ textDecoration: "none" }}>
              {num(counts.data?.openIssues ?? 0)}
            </Link>
          }
          tone="red"
        />
      </div>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush order-list striped-list">
        <div className="list-head">
          <Chips
            items={TABS.map((s) => ({ key: s, label: s === "" ? "Tất cả" : ORDER_STATUS[s].label, count: s === "" ? total : by[s] ?? 0, alert: s === "RETURNING" }))}
            value={status}
            onChange={(s) => filter("status", s)}
          />
          <span className="spacer" />
          <button className="icon-btn" aria-label="Tải lại" title="Tải lại" onClick={() => void Promise.all([list.reload(), counts.reload()])}>
            <img src={refreshIcon} alt="" />
          </button>
        </div>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            filter("q", q.trim());
          }}
        >
          <input className="search" placeholder="Mã đơn, mã vận đơn, người nhận, SĐT" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={get("channel")} onChange={(e) => filter("channel", e.target.value)}>
            <option value="">Tất cả gian hàng</option>
            {(channels.data ?? []).map((c) => (
              <option key={c.channelAccountId} value={c.channelAccountId}>
                {c.name}
              </option>
            ))}
          </select>
          <input type="date" value={get("from")} onChange={(e) => filter("from", e.target.value)} title="Từ ngày" />
          <input type="date" value={get("to")} onChange={(e) => filter("to", e.target.value)} title="Đến ngày" />
        </form>
        <Alert message={bulkMessage} />
        {pickedOrders.length > 0 && (
          <div className="bulk-bar">
            <span>
              Đã chọn <b>{pickedOrders.length}</b> đơn
            </span>
            <span className="spacer" />
            <button onClick={() => window.open(`/app/orders/print?ids=${pickedOrders.map((o) => o.orderId).join(",")}`, "_blank")}>In phiếu giao</button>
            {manage && pickedOrders.some((o) => o.status === "SHIPPING") && (
              <button disabled={bulkBusy} onClick={() => void bulkStatus("SHIPPING", "DELIVERED", "Đánh dấu đã giao")}>
                Đã giao ({pickedOrders.filter((o) => o.status === "SHIPPING").length})
              </button>
            )}
            {manage && pickedOrders.some((o) => o.status === "DELIVERED") && (
              <button className="primary" disabled={bulkBusy} onClick={() => void bulkStatus("DELIVERED", "COMPLETED", "Hoàn tất")}>
                Hoàn tất ({pickedOrders.filter((o) => o.status === "DELIVERED").length})
              </button>
            )}
            <button className="ghost" disabled={bulkBusy} onClick={() => setPicked(new Set())}>
              Bỏ chọn
            </button>
          </div>
        )}
        {list.data?.items.length === 0 ? (
          <Empty>Không có đơn nào.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="pick">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả đơn trên trang"
                    checked={allPicked}
                    onChange={() => setPicked(allPicked ? new Set() : new Set(items.map((o) => o.orderId)))}
                  />
                </th>
                <th className="stt">STT</th>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>SĐT</th>
                <th>Sản phẩm</th>
                <th className="num">Tổng tiền</th>
                <th className="num">COD</th>
                <th>Thời gian tạo</th>
                <th>Trạng thái</th>
                <th>Vận chuyển</th>
                <th>Vấn đề</th>
              </tr>
            </thead>
            <tbody>
              {items.map((o, index) => (
                <tr key={o.orderId} className="clickable" onClick={() => navigate(`/app/orders/${o.orderId}`)}>
                  <td className="pick" onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" aria-label={`Chọn đơn ${o.code}`} checked={picked.has(o.orderId)} onChange={() => toggle(o.orderId)} />
                  </td>
                  <td className="stt">{(list.data?.page ?? 0) * (list.data?.size ?? 30) + index + 1}</td>
                  <td>
                    <div className="stack">
                      <span className="code-link">{o.code}</span>
                      <ChannelBadge type={o.channelType} />
                    </div>
                  </td>
                  <td style={{ maxWidth: 140 }}>{o.customerName ?? <span className="muted">Khách lẻ</span>}</td>
                  <td className="phone">{o.customerPhone ?? "—"}</td>
                  <td>
                    <div className="cell-main">
                      <span className="thumb">{initials(o.firstItemName ?? "?")}</span>
                      <div>
                        <div className="strong" style={{ fontSize: "0.86rem" }}>
                          {o.firstItemName ?? "—"}
                        </div>
                        <div className="sub">
                          SL {o.itemCount}
                          {o.firstItemSkuCode && ` · ${o.firstItemSkuCode}`}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="num strong">{money(o.total)}</td>
                  <td className="num">
                    {money(o.codAmount)}
                    <div className="hint">{PAYMENT_SHORT[o.paymentMethod]}</div>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{shortDateTime(o.orderedAt)}</td>
                  <td>
                    <OrderStatusBadge status={o.status} />
                  </td>
                  <td>
                    {o.carrier ? (
                      <>
                        <div>{CARRIERS[o.carrier]}</div>
                        <div className="muted small">{o.trackingCode ?? "Chưa có mã vận đơn"}</div>
                      </>
                    ) : (
                      <span className="muted small">Chưa có mã vận đơn</span>
                    )}
                  </td>
                  <td>
                    {o.openIssueType ? (
                      <span className="pill red">{ISSUE_TYPES[o.openIssueType as IssueType] ?? o.openIssueType}</span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {items.length > 0 && (
          <div className="list-foot">
            <span>
              Số đơn <b>{num(list.data?.totalItems ?? items.length)}</b>
            </span>
            <span>
              Người mua trả{onePage ? "" : " (trang này)"}: <b>{money(pageSum)}</b>
            </span>
            <span>
              Thu hộ COD{onePage ? "" : " (trang này)"}: <b>{money(pageCod)}</b>
            </span>
          </div>
        )}
        {(list.data?.totalPages ?? 1) > 1 && <Pager page={list.data} onPage={setPage} />}
      </section>
    </div>
  );
}

interface FormLine {
  skuId: string;
  skuCode: string;
  name: string;
  kind: string;
  quantity: number;
  unitPrice: string;
}

const digits = (value: string) => value.replace(/\D/g, "");

/** UC-04.9 Tạo đơn tay, also used to edit a pending order. */
export function OrderFormPage() {
  const { orderId } = useParams();
  const editing = !!orderId;
  const navigate = useNavigate();
  const { can } = useSession();
  const requestKey = useMemo(() => crypto.randomUUID(), []);
  const channels = useLoad(() => api.get<Channel[]>(`${BASE}/channel-accounts`), []);
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const existing = useLoad(() => (orderId ? api.get<Order>(`${BASE}/orders/${orderId}`) : Promise.resolve(null)), [orderId]);
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    channelAccountId: "",
    customerSource: "",
    warehouseId: "",
    discount: "",
    shippingFee: "",
    surcharge: "",
    paymentMethod: "COD" as PaymentMethod,
    depositAmount: "",
    note: "",
  });
  const [customer, setCustomer] = useState({ phone: "", name: "", province: "", district: "", ward: "", addressLine: "" });
  const [lines, setLines] = useState<FormLine[]>([]);
  const [available, setAvailable] = useState<Record<string, SkuStock>>({});
  const [suggestions, setSuggestions] = useState<Customer[]>([]);

  const usableChannels = (channels.data ?? []).filter((c) => c.status === "ACTIVE" && c.channelType !== "SHOPEE" && c.channelType !== "TIKTOK_SHOP");
  const usableWarehouses = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE");

  useEffect(() => {
    const o = existing.data;
    if (!o) return;
    setForm({
      channelAccountId: o.channelAccountId,
      customerSource: o.customerSource ?? "",
      warehouseId: o.warehouseId,
      discount: o.discount ? String(o.discount) : "",
      shippingFee: o.shippingFee ? String(o.shippingFee) : "",
      surcharge: o.surcharge ? String(o.surcharge) : "",
      paymentMethod: o.paymentMethod,
      depositAmount: o.paymentMethod === "DEPOSIT" ? String(o.prepaid) : "",
      note: o.note ?? "",
    });
    const c = o.customer;
    setCustomer({
      phone: c?.phone ?? "",
      name: c?.name ?? "",
      province: c?.province ?? "",
      district: c?.district ?? "",
      ward: c?.ward ?? "",
      addressLine: c?.addressLine ?? "",
    });
    setLines(o.lines.map((l) => ({ skuId: l.skuId, skuCode: l.skuCode, name: l.name, kind: l.kind, quantity: l.quantity, unitPrice: String(l.unitPrice) })));
  }, [existing.data]);

  useEffect(() => {
    if (editing) return;
    if (!form.channelAccountId && usableChannels.length > 0) {
      const first = usableChannels[0];
      setForm((f) => ({ ...f, channelAccountId: first.channelAccountId, warehouseId: f.warehouseId || first.defaultWarehouseId || "" }));
    }
    if (!form.warehouseId && usableWarehouses.length > 0) {
      setForm((f) => ({ ...f, warehouseId: f.warehouseId || (usableWarehouses.find((w) => w.isDefault) ?? usableWarehouses[0]).warehouseId }));
    }
  }, [editing, usableChannels, usableWarehouses, form.channelAccountId, form.warehouseId]);

  async function loadStock(skuId: string) {
    if (!can("STOCK_VIEW") || available[skuId]) return;
    try {
      const stock = await api.get<SkuStock>(`${BASE}/inventory/stock/${skuId}`);
      setAvailable((a) => ({ ...a, [skuId]: stock }));
    } catch {
      /* stock is a hint only */
    }
  }

  useEffect(() => {
    lines.forEach((l) => void loadStock(l.skuId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines.length]);

  async function lookupCustomer(phone: string) {
    if (phone.replace(/\D/g, "").length < 4) return setSuggestions([]);
    try {
      setSuggestions(await api.get<Customer[]>(`${BASE}/customers${query({ q: phone, limit: 5 })}`));
    } catch {
      setSuggestions([]);
    }
  }

  function pick(sku: Sku) {
    const found = lines.findIndex((l) => l.skuId === sku.skuId);
    if (found >= 0) setLines(lines.map((l, i) => (i === found ? { ...l, quantity: l.quantity + 1 } : l)));
    else setLines([...lines, { skuId: sku.skuId, skuCode: sku.skuCode, name: sku.name, kind: sku.kind, quantity: 1, unitPrice: String(sku.salePrice) }]);
  }

  function availableIn(skuId: string) {
    const stock = available[skuId];
    if (!stock) return null;
    if (stock.total.kind === "BUNDLE") return stock.total.available;
    return stock.warehouses.find((w) => w.warehouseId === form.warehouseId)?.available ?? 0;
  }

  const subtotal = lines.reduce((s, l) => s + l.quantity * Number(l.unitPrice || 0), 0);
  const total = subtotal - Number(form.discount || 0) + Number(form.shippingFee || 0) + Number(form.surcharge || 0);
  const prepaid = form.paymentMethod === "BANK_TRANSFER" ? total : form.paymentMethod === "DEPOSIT" ? Number(form.depositAmount || 0) : 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      requestKey: editing ? null : requestKey,
      channelAccountId: form.channelAccountId,
      customerSource: blank(form.customerSource),
      warehouseId: form.warehouseId || null,
      customer: {
        phone: blank(customer.phone),
        name: blank(customer.name),
        province: blank(customer.province),
        district: blank(customer.district),
        ward: blank(customer.ward),
        addressLine: blank(customer.addressLine),
      },
      lines: lines.map((l) => ({ skuId: l.skuId, quantity: l.quantity, unitPrice: Number(l.unitPrice || 0) })),
      discount: Number(form.discount || 0),
      shippingFee: Number(form.shippingFee || 0),
      surcharge: Number(form.surcharge || 0),
      paymentMethod: form.paymentMethod,
      depositAmount: form.paymentMethod === "DEPOSIT" ? Number(form.depositAmount || 0) : null,
      note: blank(form.note),
    };
    let saved: Order | null = null;
    const ok = await run(async () => {
      saved = editing ? await api.put<Order>(`${BASE}/orders/${orderId}`, body) : await api.post<Order>(`${BASE}/orders`, body);
    });
    if (ok && saved) navigate(`/app/orders/${(saved as Order).orderId}`, { replace: editing });
  }

  const setC = (key: keyof typeof customer) => (e: { target: { value: string } }) => setCustomer({ ...customer, [key]: e.target.value });

  if (existing.data && existing.data.status !== "PENDING") return <div className="alert error">Chỉ sửa được đơn đang chờ xử lý.</div>;

  return (
    <form onSubmit={submit}>
      <Link className="back" to={editing ? `/app/orders/${orderId}` : "/app/orders"}>
        ← {editing ? "Chi tiết đơn" : "Đơn hàng"}
      </Link>
      <PageHead title={editing ? `Sửa đơn ${existing.data?.code ?? ""}` : "Tạo đơn tay"} sub="Đơn tạo xong giữ hàng ngay trong kho đã chọn.">
        <button type="button" onClick={() => navigate(-1)}>
          Hủy
        </button>
        <button className="primary" disabled={busy || lines.length === 0 || !form.channelAccountId}>
          {editing ? "Lưu đơn" : "Tạo đơn"}
        </button>
      </PageHead>
      <Alert message={message} />
      {channels.error && <div className="alert error">{channels.error}</div>}
      <div className="order-form-top" style={{ gridTemplateColumns: "1fr" }}>
          <section className="card">
            <h2 className="card-title">
              <span className="ico">▣</span> Sản phẩm
            </h2>
            <SkuPicker onPick={pick} placeholder="Tìm tên sản phẩm, SKU hoặc mã vạch – chọn để thêm vào đơn" />
            <table style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="num">Số lượng</th>
                  <th className="num">Đơn giá</th>
                  <th className="num">Thành tiền</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, index) => {
                  const avail = availableIn(l.skuId);
                  return (
                    <tr key={l.skuId}>
                      <td>
                        <div>
                          <span className="mono">{l.skuCode}</span> {l.kind === "BUNDLE" && <Badge tone="purple">Gói</Badge>}
                        </div>
                        <div className="muted small">{l.name}</div>
                        {avail !== null && (
                          <div className={`small ${avail < l.quantity ? "red-text" : "muted"}`}>
                            Có thể bán: {num(avail)}
                            {avail < l.quantity && " · không đủ hàng để giữ cho đơn"}
                          </div>
                        )}
                      </td>
                      <td className="num">
                        <input
                          className="qty"
                          type="number"
                          min={1}
                          value={l.quantity}
                          onChange={(e) => setLines(lines.map((x, i) => (i === index ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x)))}
                        />
                      </td>
                      <td className="num">
                        <input
                          className="money"
                          inputMode="numeric"
                          value={l.unitPrice}
                          onChange={(e) => setLines(lines.map((x, i) => (i === index ? { ...x, unitPrice: digits(e.target.value) } : x)))}
                        />
                      </td>
                      <td className="num strong">{money(l.quantity * Number(l.unitPrice || 0))}</td>
                      <td>
                        <button type="button" className="icon" onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">
                      Chưa có sản phẩm. Tìm và chọn một hoặc nhiều sản phẩm ở ô trên.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
      </div>
      <div className="order-form-grid">
          <section className="card">
            <h2 className="card-title">
              <span className="ico">₫</span> Giá trị đơn hàng
            </h2>
            <label>
              Hình thức
              <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}>
                {Object.entries(PAYMENT_METHOD).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {form.paymentMethod === "DEPOSIT" && (
              <label>
                Tiền cọc (₫)
                <input inputMode="numeric" value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: digits(e.target.value) })} />
              </label>
            )}
            <div className="form-grid three">
              <label>
                Giảm giá
                <input inputMode="numeric" value={form.discount} onChange={(e) => setForm({ ...form, discount: digits(e.target.value) })} />
              </label>
              <label>
                Phí ship
                <input inputMode="numeric" value={form.shippingFee} onChange={(e) => setForm({ ...form, shippingFee: digits(e.target.value) })} />
              </label>
              <label>
                Phụ thu
                <input inputMode="numeric" value={form.surcharge} onChange={(e) => setForm({ ...form, surcharge: digits(e.target.value) })} />
              </label>
            </div>
            <div className="sum-row">
              <span className="muted">Tiền hàng</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="sum-row total">
              <span>Tổng đơn</span>
              <span>{money(total)}</span>
            </div>
            <div className="sum-row">
              <span className="muted">Đã trả trước</span>
              <span>{money(prepaid)}</span>
            </div>
            <div className="sum-row strong">
              <span>Thu hộ (COD)</span>
              <span className="green-text">{money(Math.max(0, total - prepaid))}</span>
            </div>
          </section>
          <section className="card">
            <h2 className="card-title">
              <span className="ico">⇄</span> Nguồn đơn
            </h2>
            <label>
              Kênh chốt đơn *
              <select
                value={form.channelAccountId}
                required
                onChange={(e) => {
                  const channel = usableChannels.find((c) => c.channelAccountId === e.target.value);
                  setForm({ ...form, channelAccountId: e.target.value, warehouseId: channel?.defaultWarehouseId ?? form.warehouseId });
                }}
              >
                {usableChannels.map((c) => (
                  <option key={c.channelAccountId} value={c.channelAccountId}>
                    {c.name} · {CHANNEL_LABELS[c.channelType]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nguồn khách
              <input value={form.customerSource} maxLength={100} placeholder="VD: Inbox page, comment livestream" onChange={(e) => setForm({ ...form, customerSource: e.target.value })} />
            </label>
            <label>
              Kho xuất
              <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                {usableWarehouses.map((w) => (
                  <option key={w.warehouseId} value={w.warehouseId}>
                    {w.name}
                    {!w.openingLocked && " (chưa chốt tồn đầu kỳ)"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú
              <textarea rows={2} maxLength={1000} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
          </section>
          <section className="card">
            <h2 className="card-title">
              <span className="ico">👤</span> Khách hàng & nhận hàng
            </h2>
            <div className="form-grid">
              <label className="picker">
                <span>
                  Số điện thoại {form.paymentMethod === "COD" && <span className="req">*</span>}
                </span>
                <input
                  value={customer.phone}
                  required={form.paymentMethod === "COD"}
                  onChange={(e) => {
                    setCustomer({ ...customer, phone: e.target.value });
                    void lookupCustomer(e.target.value);
                  }}
                  onBlur={() => window.setTimeout(() => setSuggestions([]), 150)}
                />
                {suggestions.length > 0 && (
                  <div className="picker-list">
                    {suggestions.map((c) => (
                      <button
                        type="button"
                        key={c.customerId}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setCustomer({
                            phone: c.phone ?? "",
                            name: c.name ?? "",
                            province: c.province ?? "",
                            district: c.district ?? "",
                            ward: c.ward ?? "",
                            addressLine: c.addressLine ?? "",
                          });
                          setSuggestions([]);
                        }}
                      >
                        <span>
                          <strong>{c.phone}</strong> · {c.name}
                        </span>
                        <span className="muted">{c.orderCount} đơn</span>
                      </button>
                    ))}
                  </div>
                )}
              </label>
              <label>
                Tên khách
                <input value={customer.name} maxLength={150} onChange={setC("name")} />
              </label>
              <label>
                Tỉnh / Thành phố
                <input value={customer.province} maxLength={100} onChange={setC("province")} />
              </label>
              <label>
                Quận / Huyện
                <input value={customer.district} maxLength={100} onChange={setC("district")} />
              </label>
              <label>
                Phường / Xã
                <input value={customer.ward} maxLength={100} onChange={setC("ward")} />
              </label>
              <label>
                <span>
                  Địa chỉ chi tiết {form.paymentMethod === "COD" && <span className="req">*</span>}
                </span>
                <input value={customer.addressLine} maxLength={500} required={form.paymentMethod === "COD"} onChange={setC("addressLine")} />
              </label>
            </div>
          </section>
      </div>
    </form>
  );
}

/** UC-04.2 Chi tiết đơn with hand-over, status, cancel, payment and return receipt. */
export function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { can } = useSession();
  const order = useLoad(() => api.get<Order>(`${BASE}/orders/${orderId}`), [orderId]);
  const { message, setMessage, busy, run } = useAction();
  const [dialog, setDialog] = useState<"ship" | "tracking" | "cancel" | "returning" | "receive" | null>(null);
  const [tab, setTab] = useState<"lines" | "history">("lines");
  const [paying, setPaying] = useState<PaymentKind | null>(null);
  const o = order.data;
  if (order.error) return <div className="alert error">{order.error}</div>;
  if (!o) return <div className="muted">Đang tải…</div>;
  const manage = can("ORDER_MANUAL_MANAGE");

  async function act(action: () => Promise<Order>, success: string) {
    const ok = await run(async () => order.setData(await action()), success);
    if (ok) setDialog(null);
  }

  const next = new Set(o.nextStatuses);
  const costView = o.totalCost !== null || can("COST_VIEW");
  const returned = o.status === "RETURNED" || o.lines.some((l) => l.returnedIntact !== null);

  return (
    <div>
      <PageHead
        title={`Đơn ${o.code}`}
        sub={
          <span className="row" style={{ marginTop: 6 }}>
            <OrderStatusBadge status={o.status} />
            <PaymentBadge status={o.paymentStatus} />
          </span>
        }
      >
        <button onClick={() => window.open(`/app/orders/print?ids=${o.orderId}`, "_blank")}>In phiếu giao</button>
        {manage && o.status === "PENDING" && (
          <>
            <button className="danger" onClick={() => setDialog("cancel")}>
              Hủy đơn
            </button>
            <button onClick={() => navigate(`/app/orders/${o.orderId}/edit`)}>Sửa đơn</button>
            <button className="primary" onClick={() => setDialog("ship")}>
              Giao cho vận chuyển
            </button>
          </>
        )}
        {manage && o.status === "SHIPPING" && <button onClick={() => setDialog("tracking")}>Sửa vận đơn</button>}
        {manage && next.has("RETURNING") && (
          <button className="danger" onClick={() => setDialog("returning")}>
            Chuyển hoàn
          </button>
        )}
        {manage && next.has("DELIVERED") && (
          <button className="primary" disabled={busy} onClick={() => void act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/status`, { status: "DELIVERED" }), "Đã ghi nhận giao thành công.")}>
            Cập nhật kết quả giao
          </button>
        )}
        {manage && next.has("COMPLETED") && (
          <button className="primary" disabled={busy} onClick={() => void act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/status`, { status: "COMPLETED" }), "Đơn đã hoàn tất.")}>
            Hoàn tất
          </button>
        )}
        {can("RETURN_CONFIRM") && next.has("RETURNED") && (
          <button className="primary" onClick={() => setDialog("receive")}>
            Xác nhận nhận hàng hoàn
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      {o.status === "PENDING" && !o.stockReserved && <div className="alert warn">Kho chưa chốt tồn đầu kỳ nên đơn chưa giữ hàng; hàng sẽ được giữ khi chốt.</div>}
      {o.cancelReason && <div className="alert error">Lý do hủy: {o.cancelReason}</div>}
      <div className="info-grid">
        <section className="info-card">
          <h3>
            <span className="ico"><img src={customerIcon} alt="" /></span> Khách hàng
          </h3>
          <div className="info-row">
            <span>Người nhận</span>
            <span>{o.customer?.name ?? "Khách lẻ"}</span>
          </div>
          <div className="info-row">
            <span>Điện thoại</span>
            <span>{o.customer?.phone ?? "—"}</span>
          </div>
          <div className="info-row">
            <span>Địa chỉ</span>
            <span>{[o.customer?.addressLine, o.customer?.ward, o.customer?.district, o.customer?.province].filter(Boolean).join(", ") || "—"}</span>
          </div>
        </section>
        <section className="info-card">
          <h3>
            <span className="ico"><img src={deliveryIcon} alt="" /></span> Vận chuyển
          </h3>
          <div className="info-row">
            <span>Đơn vị</span>
            <span>{o.carrier ? CARRIERS[o.carrier] : "—"}</span>
          </div>
          <div className="info-row">
            <span>Mã vận đơn</span>
            <span>{o.trackingCode ?? "—"}</span>
          </div>
          <div className="info-row">
            <span>Kho xuất</span>
            <span>{o.warehouseName}</span>
          </div>
          <div className="info-row">
            <span>Phí ship khách trả</span>
            <span>{money(o.shippingFee)}</span>
          </div>
          {o.carrierFee !== null && (
            <div className="info-row">
              <span>Phí trả nhà vận chuyển</span>
              <span>{money(o.carrierFee)}</span>
            </div>
          )}
          {o.shippedAt && (
            <div className="info-row">
              <span>Bàn giao</span>
              <span>{dateTime(o.shippedAt)}</span>
            </div>
          )}
          {o.deliveredAt && (
            <div className="info-row">
              <span>Giao thành công</span>
              <span>{dateTime(o.deliveredAt)}</span>
            </div>
          )}
        </section>
        <section className="info-card">
          <h3>
            <span className="ico"><img src={paymentIcon} alt="" /></span> Thanh toán
          </h3>
          <div className="info-row">
            <span>Phương thức</span>
            <span>{PAYMENT_SHORT[o.paymentMethod]}</span>
          </div>
          <div className="info-row">
            <span>Tiền hàng</span>
            <span>{money(o.subtotal)}</span>
          </div>
          <div className="info-row">
            <span>Giảm giá</span>
            <span>{money(o.discount)}</span>
          </div>
          <div className="info-row">
            <span>Khách phải trả</span>
            <span className="green-text">{money(o.total)}</span>
          </div>
          <div className="info-row">
            <span>Trạng thái thu</span>
            <span>
              <PaymentBadge status={o.paymentStatus} />
            </span>
          </div>
          <div className="info-row">
            <span>Đã thu</span>
            <span>{money(o.paidAmount)}</span>
          </div>
          {amountOwed(o) > 0 && (
            <div className="info-row">
              <span>Còn phải thu</span>
              <span>{money(amountOwed(o))}</span>
            </div>
          )}
          <PaymentHistory payments={o.payments ?? []} />
          {manage && (
            <div className="row" style={{ marginTop: 8, flexWrap: "wrap", gap: 8 }}>
              {o.total > o.paidAmount && o.status !== "CANCELLED" && o.status !== "RETURNED" && (
                <button onClick={() => setPaying("PAYMENT")}>Ghi nhận đã thu</button>
              )}
              {o.paidAmount > 0 && <button onClick={() => setPaying("REFUND")}>Ghi hoàn tiền</button>}
            </div>
          )}
          <div className="money-box">
            <span>Phải trả trước (theo đơn)</span>
            <span>{money(o.prepaid)}</span>
          </div>
        </section>
        <section className="info-card">
          <h3>
            <span className="ico"><img src={sourceIcon} alt="" /></span> Nguồn đơn
          </h3>
          <div className="info-row">
            <span>Kênh</span>
            <span>{o.channelName}</span>
          </div>
          <div className="info-row">
            <span>Mã đơn</span>
            <span>{o.code}</span>
          </div>
          <div className="info-row">
            <span>Đặt lúc</span>
            <span>{shortDateTime(o.orderedAt)}</span>
          </div>
          <div className="info-row">
            <span>Nguồn khách</span>
            <span>{o.customerSource ?? "—"}</span>
          </div>
          <div className="info-row">
            <span>Phụ trách</span>
            <span>{o.assigneeName ?? "—"}</span>
          </div>
        </section>
      </div>
      <div className="note-grid">
        <section className="card" style={{ marginBottom: 0 }}>
          <h3 style={{ marginTop: 0 }}>Ghi chú</h3>
          <div className="order-note">
            {o.note ?? "Chưa có ghi chú."}
          </div>
          <div className="hint" style={{ marginTop: 8 }}>
            Ghi chú sửa được khi đơn còn chờ xử lý (Sửa đơn).
          </div>
        </section>
        <section className="collect-card">
          <div className="info-row">
            <span>Tiền cần thu</span>
            <span>{money(o.codAmount)}</span>
          </div>
          <div className="info-row">
            <span>COD</span>
            <span>{money(o.codAmount)}</span>
          </div>
          {o.totalCost !== null && (
            <>
              <div className="info-row">
                <span>Giá vốn</span>
                <span>{money(o.totalCost)}</span>
              </div>
              <div className="info-row">
                <span>Lãi gộp</span>
                <span className="green-text">{money(o.grossProfit)}</span>
              </div>
            </>
          )}
          <div className="hint" style={{ marginTop: 6 }}>
            Đơn sàn: sàn thu tiền của người mua, tiền về qua Quyết toán.
          </div>
        </section>
      </div>
      <Segmented
        items={[
          { key: "lines", label: "Dòng hàng & tiền", count: o.lines.length },
          { key: "history", label: "Lịch sử trạng thái", count: o.history.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "lines" ? (
        <section className="card flush">
          <table>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>SKU nội bộ</th>
                <th className="num">SL</th>
                <th className="num">Đơn giá</th>
                <th className="num">Thành tiền</th>
                {costView && <th className="num">Giá vốn</th>}
                {returned && <th className="num">Hoàn về (tốt / lỗi)</th>}
              </tr>
            </thead>
            <tbody>
              {o.lines.map((l) => (
                <tr key={l.lineId}>
                  <td className="strong">
                    {l.name} {l.kind === "BUNDLE" && <Badge tone="purple">Gói</Badge>}
                  </td>
                  <td>
                    <Link to={`/app/stock/${l.skuId}`}>{l.skuCode}</Link>
                  </td>
                  <td className="num">{l.quantity}</td>
                  <td className="num">{money(l.unitPrice)}</td>
                  <td className="num strong">{money(l.lineTotal)}</td>
                  {costView && <td className="num">{l.unitCost === null ? <Badge tone="amber">Thiếu</Badge> : money(l.unitCost)}</td>}
                  {returned && (
                    <td className="num">
                      {l.returnedIntact ?? 0} / {l.returnedDamaged ?? 0}
                    </td>
                  )}
                </tr>
              ))}
              {[
                ["Tổng tiền hàng", o.subtotal],
                ["Giảm giá người bán", o.discount],
                ["Phí vận chuyển người mua trả", o.shippingFee],
                ...(o.surcharge > 0 ? [["Phụ thu", o.surcharge] as [string, number]] : []),
              ].map(([label, value]) => (
                <tr key={label as string} className="sum">
                  <td colSpan={4}>{label}</td>
                  <td className="num">{money(value as number)}</td>
                  {costView && <td />}
                  {returned && <td />}
                </tr>
              ))}
              <tr className="sum total">
                <td colSpan={4}>Tổng người mua trả</td>
                <td className="num">{money(o.total)}</td>
                {costView && <td />}
                {returned && <td />}
              </tr>
            </tbody>
          </table>
        </section>
      ) : (
        <section className="card">
          <ul className="timeline">
            {o.history.map((h, index) => (
              <li key={index}>
                <div>
                  <strong>{ORDER_STATUS[h.toStatus].label}</strong> <span className="muted small">{dateTime(h.changedAt)}</span>
                </div>
                <div className="muted small">
                  {h.changedByName ?? "Hệ thống"}
                  {h.note && ` · ${h.note}`}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {paying && (
        <PaymentModal
          order={o}
          kind={paying}
          onClose={() => setPaying(null)}
          onSaved={(saved, text) => {
            order.setData(saved);
            setPaying(null);
            setMessage({ kind: "info", text });
          }}
        />
      )}
      {dialog === "ship" && <ShipModal order={o} busy={busy} onClose={() => setDialog(null)} onSubmit={(body) => act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/ship`, body), "Đã bàn giao cho đơn vị vận chuyển.")} />}
      {dialog === "tracking" && (
        <ShipModal order={o} busy={busy} trackingOnly onClose={() => setDialog(null)} onSubmit={(body) => act(() => api.put<Order>(`${BASE}/orders/${o.orderId}/tracking`, body), "Đã cập nhật vận đơn.")} />
      )}
      {dialog === "cancel" && (
        <ReasonModal
          title={`Hủy đơn ${o.code}?`}
          text={
            o.paidAmount > 0
              ? `Hàng đang giữ cho đơn được nhả lại kho. Shop đã thu ${money(o.paidAmount)} của khách: sau khi hủy cần hoàn tiền và ghi "Ghi hoàn tiền".`
              : "Hàng đang giữ cho đơn được nhả lại kho."
          }
          action="Hủy đơn"
          required
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(reason) => act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/cancel`, { reason }), "Đã hủy đơn.")}
        />
      )}
      {dialog === "returning" && (
        <ReasonModal
          title={`Chuyển hoàn đơn ${o.code}?`}
          text="Hàng chuyển sang 'Đang hoàn' cho tới khi kho xác nhận nhận lại."
          action="Chuyển hoàn"
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(note) => act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/status`, { status: "RETURNING", note: note || null }), "Đơn đang hoàn.")}
        />
      )}
      {dialog === "receive" && (
        <ReceiveReturnModal
          order={o}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(body) => act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/return-receipt`, body), "Đã nhận hàng hoàn vào kho.")}
        />
      )}
    </div>
  );
}

function ShipModal({
  order,
  trackingOnly,
  busy,
  onClose,
  onSubmit,
}: {
  order: Order;
  trackingOnly?: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [carrier, setCarrier] = useState<Carrier>(order.carrier ?? "GHN");
  const [trackingCode, setTrackingCode] = useState(order.trackingCode ?? "");
  const [fee, setFee] = useState(order.carrierFee === null ? "" : String(order.carrierFee));
  const [handedOverAt, setHandedOverAt] = useState(toLocalInput(new Date()));
  return (
    <Modal
      title={trackingOnly ? "Sửa vận đơn" : "Giao cho đơn vị vận chuyển"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button
            className="primary"
            disabled={busy || (carrier !== "SELF_DELIVERY" && !trackingCode.trim())}
            onClick={() =>
              onSubmit({
                carrier,
                trackingCode: blank(trackingCode),
                carrierFee: fee === "" ? null : Number(fee),
                ...(trackingOnly ? {} : { handedOverAt: new Date(handedOverAt).toISOString() }),
              })
            }
          >
            {trackingOnly ? "Lưu" : "Xác nhận bàn giao"}
          </button>
        </>
      }
    >
      {!trackingOnly && <p className="muted">Hàng trừ khỏi tồn kho khi bàn giao.</p>}
      <label>
        Đơn vị vận chuyển
        <select value={carrier} onChange={(e) => setCarrier(e.target.value as Carrier)}>
          {Object.entries(CARRIERS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Mã vận đơn {carrier !== "SELF_DELIVERY" && <span className="req">*</span>}
        <input value={trackingCode} maxLength={50} onChange={(e) => setTrackingCode(e.target.value)} />
      </label>
      <div className="form-grid">
        <label>
          Phí vận chuyển (₫)
          <input inputMode="numeric" value={fee} onChange={(e) => setFee(digits(e.target.value))} />
        </label>
        {!trackingOnly && (
          <label>
            Thời điểm bàn giao
            <input type="datetime-local" value={handedOverAt} onChange={(e) => setHandedOverAt(e.target.value)} />
          </label>
        )}
      </div>
    </Modal>
  );
}

function ReasonModal({
  title,
  text,
  action,
  required,
  busy,
  onClose,
  onSubmit,
}: {
  title: string;
  text: string;
  action: string;
  required?: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Đóng</button>
          <button className="danger-solid" disabled={busy || (required && !reason.trim())} onClick={() => onSubmit(reason.trim())}>
            {action}
          </button>
        </>
      }
    >
      <p className="muted">{text}</p>
      <label>
        {required ? "Lý do *" : "Ghi chú"}
        <textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
    </Modal>
  );
}

/** UC-04.7 Xác nhận nhận hàng hoàn: intact goes back to stock, damaged is recorded apart. */
function ReceiveReturnModal({
  order,
  busy,
  onClose,
  onSubmit,
}: {
  order: Order;
  busy: boolean;
  onClose: () => void;
  onSubmit: (body: Record<string, unknown>) => void;
}) {
  const [rows, setRows] = useState(order.lines.map((l) => ({ orderLineId: l.lineId, intactQuantity: l.quantity, damagedQuantity: 0 })));
  const [note, setNote] = useState("");
  const short = rows.some((r, i) => r.intactQuantity + r.damagedQuantity < order.lines[i].quantity);
  return (
    <Modal
      title={`Nhận hàng hoàn · ${order.code}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" disabled={busy} onClick={() => onSubmit({ lines: rows, note: blank(note) })}>
            Xác nhận nhận hàng
          </button>
        </>
      }
    >
      <table>
        <thead>
          <tr>
            <th>Sản phẩm</th>
            <th className="num">Đã gửi</th>
            <th className="num">Nhận về tốt</th>
            <th className="num">Nhận về lỗi</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l, i) => (
            <tr key={l.lineId}>
              <td>
                <span className="mono">{l.skuCode}</span>
                <div className="muted small">{l.name}</div>
              </td>
              <td className="num">{l.quantity}</td>
              <td className="num">
                <input
                  className="qty"
                  type="number"
                  min={0}
                  max={l.quantity}
                  value={rows[i].intactQuantity}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, intactQuantity: Math.max(0, Number(e.target.value)) } : r)))}
                />
              </td>
              <td className="num">
                <input
                  className="qty"
                  type="number"
                  min={0}
                  max={l.quantity}
                  value={rows[i].damagedQuantity}
                  onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, damagedQuantity: Math.max(0, Number(e.target.value)) } : r)))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {short && <div className="alert warn" style={{ marginTop: 12 }}>Nhận về ít hơn số đã gửi: hệ thống sẽ ghi một việc "Hoàn thiếu hàng" để theo dõi.</div>}
      <label style={{ marginTop: 12 }}>
        Ghi chú
        <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}
