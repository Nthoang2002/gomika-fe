import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { errorMessage, useSession } from "../session";
import type { OrderSummary, Page, ProductSummary, Sku, StockPage } from "../types";
import { BASE, money, num, shortDateTime, useLoad } from "../ui";
import { LineChart } from "./charts";
import {
  counted,
  daysAgo,
  dayKey,
  DS,
  Head,
  Loading,
  loadOrders,
  needsRefund,
  NoWebsite,
  payment,
  Pill,
  processing,
  Stat,
  useWebsite,
} from "./kit";

export type RangeKey = "today" | "7d" | "30d" | "month" | "custom";

export function rangeOf(key: RangeKey, custom: { from: string; to: string }) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  if (key === "today") return { from: daysAgo(1), to: end };
  if (key === "7d") return { from: daysAgo(7), to: end };
  if (key === "30d") return { from: daysAgo(30), to: end };
  if (key === "month") {
    const s = new Date();
    s.setHours(0, 0, 0, 0);
    s.setDate(1);
    return { from: s, to: end };
  }
  const from = new Date(`${custom.from}T00:00:00`);
  const to = new Date(`${custom.to}T23:59:59.999`);
  return { from, to };
}

/** One point per day between from and to (at most 92 days). */
export function dailySeries(orders: OrderSummary[], from: Date, to: Date) {
  const sums = new Map<string, number>();
  for (const o of orders.filter(counted)) {
    const k = dayKey(new Date(o.orderedAt));
    sums.set(k, (sums.get(k) ?? 0) + o.total);
  }
  const points = [];
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  let guard = 0;
  while (d <= to && guard < 92) {
    const k = dayKey(d);
    points.push({ label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`, value: sums.get(k) ?? 0 });
    d.setDate(d.getDate() + 1);
    guard += 1;
  }
  return points;
}

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "7d", label: "7 ngày" },
  { key: "30d", label: "30 ngày" },
  { key: "month", label: "Tháng này" },
];

/** 02 · Tổng quan. Products, SKU and stock from Gomika; revenue and orders from the website channel. */
export function DsOverview() {
  const { can } = useSession();
  const navigate = useNavigate();
  const site = useWebsite();
  const [key, setKey] = useState<RangeKey>("7d");
  const [custom, setCustom] = useState({ from: dayKey(daysAgo(7)), to: dayKey(new Date()) });
  const [draft, setDraft] = useState(custom);
  const [search, setSearch] = useState("");
  const range = useMemo(() => rangeOf(key, custom), [key, custom]);

  const products = useLoad(() => (can("PRODUCT_VIEW") ? api.get<Page<ProductSummary>>(`${BASE}/products?size=1`) : Promise.resolve(null)), []);
  const skus = useLoad(() => (can("PRODUCT_VIEW") ? api.get<Page<Sku>>(`${BASE}/skus?size=1&kind=STANDARD`) : Promise.resolve(null)), []);
  const low = useLoad(() => (can("STOCK_VIEW") ? api.get<StockPage>(`${BASE}/inventory/stock?level=LOW&status=ACTIVE&size=1`) : Promise.resolve(null)), []);
  const best = useLoad(() => (can("STOCK_VIEW") ? api.get<StockPage>(`${BASE}/inventory/stock?status=ACTIVE&size=200`) : Promise.resolve(null)), []);

  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const channelId = site.data?.channelAccountId ?? null;
  useEffect(() => {
    if (!channelId || !can("ORDER_VIEW")) return;
    let live = true;
    setOrders(null);
    loadOrders({ channelAccountId: channelId, from: range.from.toISOString(), to: range.to.toISOString() })
      .then((list) => live && setOrders(list))
      .catch((e) => live && setOrdersError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [channelId, range, can]);

  const revenue = (orders ?? []).filter(counted).reduce((t, o) => t + o.total, 0);
  const points = orders ? dailySeries(orders, range.from, range.to) : [];
  const todo = (orders ?? []).filter((o) => o.status === "PENDING" || needsRefund(o)).slice(0, 6);
  const sellers = [...(best.data?.items ?? [])].filter((r) => r.soldLast7Days > 0).sort((a, b) => b.soldLast7Days - a.soldLast7Days).slice(0, 5);
  const maxSold = Math.max(1, ...sellers.map((s) => s.soldLast7Days));

  function apply(e: FormEvent) {
    e.preventDefault();
    if (search.trim()) {
      navigate(`${DS}/products?q=${encodeURIComponent(search.trim())}`);
      return;
    }
    if (draft.from && draft.to && draft.from <= draft.to) {
      setCustom(draft);
      setKey("custom");
    }
  }

  return (
    <div>
      <Head crumbs={[{ label: "Tổng quan" }]} title="Tổng quan" sub={`Tình hình vận hành ngày ${new Date().toLocaleDateString("vi-VN")}`} />
      <form className="ds-card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12 }} onSubmit={apply}>
        <strong style={{ fontSize: 13 }}>Thời gian</strong>
        <div className="ds-seg" role="group" aria-label="Khoảng thời gian">
          {RANGES.map((r) => (
            <button type="button" key={r.key} className={key === r.key ? "active" : ""} onClick={() => setKey(r.key)}>
              {r.label}
            </button>
          ))}
        </div>
        <input
          className="search"
          style={{ flex: 1, minWidth: 180, minHeight: 36 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm kiếm sản phẩm, SKU, danh mục…"
          aria-label="Tìm sản phẩm"
        />
        <input type="date" style={{ width: "auto", minHeight: 36 }} value={draft.from} aria-label="Từ ngày" onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
        <span className="muted">–</span>
        <input type="date" style={{ width: "auto", minHeight: 36 }} value={draft.to} aria-label="Đến ngày" onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
        <button className="primary">Áp dụng</button>
      </form>

      <div className="ds-stats">
        <Stat icon="box" label="Sản phẩm" value={products.data ? num(products.data.totalItems) : "—"} />
        <Stat icon="tag" label="SKU" value={skus.data ? num(skus.data.totalItems) : "—"} />
        <Stat icon="alert" tone="amber" label="SKU sắp hết (Gomika)" value={low.data ? num(low.data.totalItems) : "—"} />
        <Stat icon="cart" tone="green" label="Đơn website trong kỳ" value={orders ? num(orders.length) : "—"} />
      </div>

      {!site.loading && !site.data && <NoWebsite />}
      {ordersError && <div className="ds-alert error">{ordersError}</div>}

      <div className="ds-grid-2">
        <section className="ds-card">
          <div className="ds-card-head">
            <h2>Doanh thu website theo ngày</h2>
            <span className="muted small">
              Tổng: <b style={{ color: "var(--ds-text)" }}>{money(revenue)}</b>
            </span>
          </div>
          {!site.data ? <div className="ds-empty">Chưa có website.</div> : orders === null ? <Loading /> : <LineChart points={points} />}
        </section>
        <section className="ds-card">
          <div className="ds-card-head">
            <h2>Sản phẩm bán chạy</h2>
            <Link className="small" to={`${DS}/best-sellers`}>
              Xem tất cả
            </Link>
          </div>
          {best.loading ? (
            <Loading />
          ) : sellers.length === 0 ? (
            <div className="ds-empty">Chưa có SKU bán ra trong 7 ngày qua.</div>
          ) : (
            <div className="ds-bars">
              {sellers.map((s, i) => (
                <div className="ds-bar-row" key={s.skuId}>
                  <div className="top">
                    <span>
                      {i + 1}. {s.productName ?? s.name}
                      {s.optionValues?.length ? ` · ${s.optionValues.join(" / ")}` : ""}
                    </span>
                    <b>{num(s.soldLast7Days)} sp</b>
                  </div>
                  <div className="ds-bar-track">
                    <div className="ds-bar-fill" style={{ width: `${(s.soldLast7Days / maxSold) * 100}%` }} />
                  </div>
                </div>
              ))}
              <div className="muted small">Số bán 7 ngày qua trên mọi kênh, theo Gomika.</div>
            </div>
          )}
        </section>
      </div>

      <section className="ds-card flush">
        <div className="ds-toolbar" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Đơn hàng cần xử lý</h2>
          <Link className="small" to={`${DS}/orders`}>
            Tất cả đơn
          </Link>
        </div>
        {orders === null && site.data ? (
          <Loading />
        ) : todo.length === 0 ? (
          <div className="ds-empty">Không có đơn website nào cần xử lý trong kỳ.</div>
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
                {todo.map((o, i) => {
                  const pr = processing(o);
                  const pay = payment(o);
                  return (
                    <tr key={o.orderId}>
                      <td className="stt">{i + 1}</td>
                      <td>
                        <Link className="strong" to={`${DS}/orders?order=${o.orderId}`}>
                          {o.code}
                        </Link>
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
