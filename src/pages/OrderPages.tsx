import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type {
  Carrier,
  Channel,
  Customer,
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
} from "../types";
import {
  Alert,
  Badge,
  BASE,
  blank,
  CARRIERS,
  CHANNEL_LABELS,
  dateTime,
  Empty,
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

const TABS: (OrderStatus | "")[] = ["", "PENDING", "SHIPPING", "DELIVERED", "COMPLETED", "RETURNING", "RETURNED", "CANCELLED"];

function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_STATUS[status].tone}>{ORDER_STATUS[status].label}</Badge>;
}

function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={status === "PAID" ? "green" : status === "DEPOSIT_RECEIVED" ? "teal" : "gray"}>{PAYMENT_STATUS[status]}</Badge>;
}

/** UC-04.1 Danh sách đơn with status tabs. */
export function OrdersPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(0);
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

  const total = Object.values(counts.data?.byStatus ?? {}).reduce((s, n) => s + (n ?? 0), 0);

  return (
    <div>
      <PageHead title="Đơn hàng" sub="Đơn tạo tay từ Facebook, Zalo, bán trực tiếp…">
        {(counts.data?.openIssues ?? 0) > 0 && (
          <button onClick={() => navigate("/app/issues")}>
            ⚠ {counts.data?.openIssues} việc cần xử lý
          </button>
        )}
        {can("ORDER_MANUAL_MANAGE") && (
          <button className="primary" onClick={() => navigate("/app/orders/new")}>
            + Tạo đơn
          </button>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush">
        <div className="status-tabs">
          {TABS.map((s) => (
            <button key={s} className={status === s ? "active" : ""} onClick={() => filter("status", s)}>
              {s === "" ? "Tất cả" : ORDER_STATUS[s].label}
              <span className="count">{s === "" ? total : counts.data?.byStatus[s] ?? 0}</span>
            </button>
          ))}
        </div>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            filter("q", q.trim());
          }}
        >
          <input className="search" placeholder="Mã đơn, SĐT, tên khách, mã vận đơn" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={get("channel")} onChange={(e) => filter("channel", e.target.value)}>
            <option value="">Mọi kênh</option>
            {(channels.data ?? []).map((c) => (
              <option key={c.channelAccountId} value={c.channelAccountId}>
                {c.name}
              </option>
            ))}
          </select>
          <input type="date" value={get("from")} onChange={(e) => filter("from", e.target.value)} title="Từ ngày" />
          <input type="date" value={get("to")} onChange={(e) => filter("to", e.target.value)} title="Đến ngày" />
        </form>
        {list.data?.items.length === 0 ? (
          <Empty>Không có đơn nào.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Sản phẩm</th>
                <th>Kênh</th>
                <th className="num">Tổng tiền</th>
                <th className="num">Thu hộ</th>
                <th>Thanh toán</th>
                <th>Trạng thái</th>
                <th>Vận chuyển</th>
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((o) => (
                <tr key={o.orderId} className="clickable" onClick={() => navigate(`/app/orders/${o.orderId}`)}>
                  <td>
                    <div className="mono strong">{o.code}</div>
                    <div className="hint">{dateTime(o.orderedAt)}</div>
                  </td>
                  <td>
                    <div>{o.customerName ?? <span className="muted">Khách lẻ</span>}</div>
                    <div className="muted small">{o.customerPhone}</div>
                  </td>
                  <td>
                    {o.firstItemName}
                    <div className="muted small">{o.itemCount} sản phẩm</div>
                  </td>
                  <td>
                    <Badge tone="blue">{CHANNEL_LABELS[o.channelType]}</Badge>
                    <div className="hint">{o.channelName}</div>
                  </td>
                  <td className="num strong">{money(o.total)}</td>
                  <td className="num">{money(o.codAmount)}</td>
                  <td>
                    <PaymentBadge status={o.paymentStatus} />
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td>
                    {o.carrier ? (
                      <>
                        <div>{CARRIERS[o.carrier]}</div>
                        <div className="mono muted small">{o.trackingCode}</div>
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={list.data} onPage={setPage} />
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
      <div className="split">
        <div>
          <section className="card">
            <h2>Sản phẩm</h2>
            <SkuPicker onPick={pick} placeholder="Tìm SKU hoặc SKU gói để thêm vào đơn…" />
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
                      Chưa có sản phẩm.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
          <section className="card">
            <h2>Khách hàng & giao hàng</h2>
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
        <div>
          <section className="card">
            <h2>Thông tin đơn</h2>
            <label>
              Kênh bán *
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
            <h2>Thanh toán</h2>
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
        </div>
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
  const { message, busy, run } = useAction();
  const [dialog, setDialog] = useState<"ship" | "tracking" | "cancel" | "returning" | "receive" | null>(null);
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

  return (
    <div>
      <Link className="back" to="/app/orders">
        ← Đơn hàng
      </Link>
      <PageHead
        title={`Đơn ${o.code}`}
        sub={
          <>
            <StatusBadge status={o.status} /> <PaymentBadge status={o.paymentStatus} /> · {o.channelName} · đặt {dateTime(o.orderedAt)}
          </>
        }
      >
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
            Đã giao
          </button>
        )}
        {manage && next.has("COMPLETED") && (
          <button className="primary" disabled={busy} onClick={() => void act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/status`, { status: "COMPLETED" }), "Đơn đã hoàn tất.")}>
            Hoàn tất
          </button>
        )}
        {can("RETURN_CONFIRM") && next.has("RETURNED") && (
          <button className="primary" onClick={() => setDialog("receive")}>
            Nhận hàng hoàn
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      {o.status === "PENDING" && !o.stockReserved && <div className="alert warn">Kho chưa chốt tồn đầu kỳ nên đơn chưa giữ hàng; hàng sẽ được giữ khi chốt.</div>}
      {o.cancelReason && <div className="alert error">Lý do hủy: {o.cancelReason}</div>}
      <div className="split">
        <div>
          <section className="card flush">
            <table>
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th className="num">SL</th>
                  <th className="num">Đơn giá</th>
                  <th className="num">Thành tiền</th>
                  {costView && <th className="num">Giá vốn</th>}
                  {(o.status === "RETURNED" || o.lines.some((l) => l.returnedIntact !== null)) && <th className="num">Hoàn về (tốt / lỗi)</th>}
                </tr>
              </thead>
              <tbody>
                {o.lines.map((l) => (
                  <tr key={l.lineId}>
                    <td>
                      <Link to={`/app/stock/${l.skuId}`} className="mono">
                        {l.skuCode}
                      </Link>{" "}
                      {l.kind === "BUNDLE" && <Badge tone="purple">Gói</Badge>}
                      <div className="muted small">{l.name}</div>
                    </td>
                    <td className="num">{l.quantity}</td>
                    <td className="num">{money(l.unitPrice)}</td>
                    <td className="num strong">{money(l.lineTotal)}</td>
                    {costView && <td className="num">{l.unitCost === null ? <Badge tone="amber">Thiếu</Badge> : money(l.unitCost)}</td>}
                    {(o.status === "RETURNED" || o.lines.some((x) => x.returnedIntact !== null)) && (
                      <td className="num">
                        {l.returnedIntact ?? 0} / {l.returnedDamaged ?? 0}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ padding: "12px 16px", maxWidth: 360, marginLeft: "auto" }}>
              <div className="sum-row">
                <span className="muted">Tiền hàng</span>
                <span>{money(o.subtotal)}</span>
              </div>
              {o.discount > 0 && (
                <div className="sum-row">
                  <span className="muted">Giảm giá</span>
                  <span>−{money(o.discount)}</span>
                </div>
              )}
              {o.shippingFee > 0 && (
                <div className="sum-row">
                  <span className="muted">Phí ship</span>
                  <span>{money(o.shippingFee)}</span>
                </div>
              )}
              {o.surcharge > 0 && (
                <div className="sum-row">
                  <span className="muted">Phụ thu</span>
                  <span>{money(o.surcharge)}</span>
                </div>
              )}
              <div className="sum-row total">
                <span>Tổng đơn</span>
                <span>{money(o.total)}</span>
              </div>
              <div className="sum-row">
                <span className="muted">Đã trả trước</span>
                <span>{money(o.prepaid)}</span>
              </div>
              <div className="sum-row strong">
                <span>Thu hộ (COD)</span>
                <span className="green-text">{money(o.codAmount)}</span>
              </div>
              {o.totalCost !== null && (
                <>
                  <div className="sum-row">
                    <span className="muted">Giá vốn</span>
                    <span>{money(o.totalCost)}</span>
                  </div>
                  <div className="sum-row">
                    <span className="muted">Lãi gộp</span>
                    <span className="strong">{money(o.grossProfit)}</span>
                  </div>
                </>
              )}
            </div>
          </section>
          <section className="card">
            <h2>Lịch sử trạng thái</h2>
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
        </div>
        <div>
          <section className="card">
            <h2>Khách hàng</h2>
            {o.customer ? (
              <dl className="kv">
                <dt>Tên</dt>
                <dd>{o.customer.name ?? "—"}</dd>
                <dt>Điện thoại</dt>
                <dd>{o.customer.phone ?? "—"}</dd>
                <dt>Địa chỉ</dt>
                <dd>{[o.customer.addressLine, o.customer.ward, o.customer.district, o.customer.province].filter(Boolean).join(", ") || "—"}</dd>
              </dl>
            ) : (
              <p className="muted">Khách lẻ</p>
            )}
          </section>
          <section className="card">
            <h2>Đơn & vận chuyển</h2>
            <dl className="kv">
              <dt>Kênh</dt>
              <dd>
                {o.channelName} ({CHANNEL_LABELS[o.channelType]})
              </dd>
              {o.customerSource && (
                <>
                  <dt>Nguồn khách</dt>
                  <dd>{o.customerSource}</dd>
                </>
              )}
              <dt>Kho xuất</dt>
              <dd>{o.warehouseName}</dd>
              <dt>Phụ trách</dt>
              <dd>{o.assigneeName ?? "—"}</dd>
              <dt>Đơn vị vận chuyển</dt>
              <dd>{o.carrier ? CARRIERS[o.carrier] : "—"}</dd>
              <dt>Mã vận đơn</dt>
              <dd className="mono">{o.trackingCode ?? "—"}</dd>
              {o.carrierFee !== null && (
                <>
                  <dt>Phí vận chuyển</dt>
                  <dd>{money(o.carrierFee)}</dd>
                </>
              )}
              <dt>Bàn giao</dt>
              <dd>{dateTime(o.shippedAt)}</dd>
              <dt>Giao thành công</dt>
              <dd>{dateTime(o.deliveredAt)}</dd>
              {o.note && (
                <>
                  <dt>Ghi chú</dt>
                  <dd style={{ whiteSpace: "pre-wrap" }}>{o.note}</dd>
                </>
              )}
            </dl>
          </section>
          <section className="card">
            <h2>Thanh toán</h2>
            <dl className="kv">
              <dt>Hình thức</dt>
              <dd>{PAYMENT_METHOD[o.paymentMethod]}</dd>
              <dt>Trạng thái</dt>
              <dd>
                {manage && o.status !== "CANCELLED" ? (
                  <select
                    value={o.paymentStatus}
                    disabled={busy}
                    onChange={(e) => void act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/payment`, { paymentStatus: e.target.value }), "Đã cập nhật thanh toán.")}
                  >
                    {Object.entries(PAYMENT_STATUS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                ) : (
                  PAYMENT_STATUS[o.paymentStatus]
                )}
              </dd>
            </dl>
          </section>
        </div>
      </div>
      {dialog === "ship" && <ShipModal order={o} busy={busy} onClose={() => setDialog(null)} onSubmit={(body) => act(() => api.post<Order>(`${BASE}/orders/${o.orderId}/ship`, body), "Đã bàn giao cho đơn vị vận chuyển.")} />}
      {dialog === "tracking" && (
        <ShipModal order={o} busy={busy} trackingOnly onClose={() => setDialog(null)} onSubmit={(body) => act(() => api.put<Order>(`${BASE}/orders/${o.orderId}/tracking`, body), "Đã cập nhật vận đơn.")} />
      )}
      {dialog === "cancel" && (
        <ReasonModal
          title={`Hủy đơn ${o.code}?`}
          text="Hàng đang giữ cho đơn được nhả lại kho."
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
