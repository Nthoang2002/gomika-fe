import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { errorMessage, useSession } from "../session";
import type { Order, OrderSummary, Page, Receipt, StockPage } from "../types";
import { BASE, comingSoon, dateTime, money, num, PAYMENT_CHANNEL, query } from "../ui";
import { ColumnChart, Donut, DONUT_COLORS, type Point } from "./charts";
import { compact, counted, dayKey, DS, Head, Loading, loadOrders, NoWebsite, Pages, Pill, Stat, useWebsite } from "./kit";

/** Order details for a list of orders, a few at a time. */
async function details(orders: OrderSummary[], limit = 150) {
  const out: Order[] = [];
  const queue = orders.slice(0, limit);
  for (let i = 0; i < queue.length; i += 6) {
    const batch = await Promise.all(queue.slice(i, i + 6).map((o) => api.get<Order>(`${BASE}/orders/${o.orderId}`)));
    out.push(...batch);
  }
  return out;
}

function monthStart(offset = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return d;
}

interface Voucher {
  id: string;
  code: string;
  kind: "THU" | "CHI";
  category: string;
  detail: string;
  amount: number;
  method: string;
  by: string | null;
  at: string;
  link: string | null;
}

/** 17 · Thu chi: money received and paid back on orders, and completed purchase receipts, in one month. */
export function DsCashbook() {
  const { can } = useSession();
  const [month, setMonth] = useState(() => dayKey(monthStart()).slice(0, 7));
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"" | "THU" | "CHI">("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ vouchers: Voucher[]; truncated: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    const start = new Date(`${month}-01T00:00:00`);
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    const lookback = new Date(start);
    lookback.setMonth(lookback.getMonth() - 2);
    (async () => {
      const orders = (await loadOrders({ from: lookback.toISOString(), to: end.toISOString() })).filter((o) => o.paidAmount > 0);
      const full = await details(orders, 200);
      const vouchers: Voucher[] = [];
      for (const o of full) {
        for (const p of o.payments) {
          const at = new Date(p.receivedAt);
          if (at < start || at >= end) continue;
          vouchers.push({
            id: p.paymentId,
            code: `${p.kind === "REFUND" ? "PC" : "PT"}-${o.code}`,
            kind: p.kind === "REFUND" ? "CHI" : "THU",
            category: p.kind === "REFUND" ? "Hoàn tiền đơn" : "Bán hàng",
            detail: `${o.code}${o.customer?.name ? ` · ${o.customer.name}` : ""}`,
            amount: p.amount,
            method: PAYMENT_CHANNEL[p.method],
            by: p.recordedByName,
            at: p.receivedAt,
            link: `${DS}/orders?order=${o.orderId}`,
          });
        }
      }
      if (can("STOCK_VIEW")) {
        const receipts = await api.get<Page<Receipt>>(`${BASE}/purchase-receipts${query({ status: "COMPLETED", size: 200 })}`);
        for (const r of receipts.items) {
          if (!r.receivedAt || r.grandTotal == null) continue;
          const at = new Date(r.receivedAt);
          if (at < start || at >= end) continue;
          vouchers.push({
            id: r.receiptId,
            code: r.code,
            kind: "CHI",
            category: "Nhập hàng",
            detail: r.supplierName ?? r.warehouseName,
            amount: r.grandTotal,
            method: "—",
            by: r.createdByName,
            at: r.receivedAt,
            link: `/app/purchase-receipts/${r.receiptId}`,
          });
        }
      }
      vouchers.sort((a, b) => b.at.localeCompare(a.at));
      if (live) setData({ vouchers, truncated: orders.length > 200 });
    })().catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [month, can]);

  const shown = (data?.vouchers ?? []).filter(
    (v) => (!kind || v.kind === kind) && (!q.trim() || [v.code, v.detail, v.category].some((s) => s.toLowerCase().includes(q.trim().toLowerCase()))),
  );
  const totalIn = (data?.vouchers ?? []).filter((v) => v.kind === "THU").reduce((t, v) => t + v.amount, 0);
  const totalOut = (data?.vouchers ?? []).filter((v) => v.kind === "CHI").reduce((t, v) => t + v.amount, 0);
  const label = `tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
  const rows = shown.slice(page * 20, page * 20 + 20);

  return (
    <div>
      <Head crumbs={[{ label: "Thu chi" }]} title="Thu chi" sub="Tiền nhận và hoàn trên đơn hàng (mọi kênh) và phiếu nhập hàng đã hoàn tất, theo Gomika.">
        <input type="month" value={month} onChange={(e) => e.target.value && (setPage(0), setMonth(e.target.value))} aria-label="Tháng" style={{ width: "auto", minHeight: 36 }} />
        <button type="button" className="primary" onClick={() => comingSoon("Tạo phiếu thu/chi thủ công")}>
          + Tạo phiếu thu/chi
        </button>
      </Head>
      <div className="ds-stats">
        <Stat icon="up" tone="green" label={`Tổng thu ${label}`} value={data ? money(totalIn) : "—"} />
        <Stat icon="refund" tone="red" label={`Tổng chi ${label}`} value={data ? money(totalOut) : "—"} />
      </div>
      {error && <div className="ds-alert error">{error}</div>}
      {data?.truncated && <div className="ds-alert warn">Có hơn 200 đơn đã thu tiền trong kỳ; bảng chỉ tính 200 đơn đầu.</div>}
      <section className="ds-card flush">
        <div className="ds-toolbar">
          <input className="search" value={q} onChange={(e) => (setPage(0), setQ(e.target.value))} placeholder="Tìm mã phiếu, mô tả…" aria-label="Tìm phiếu" />
          <select value={kind} onChange={(e) => (setPage(0), setKind(e.target.value as "" | "THU" | "CHI"))} aria-label="Loại">
            <option value="">Tất cả loại</option>
            <option value="THU">Thu</option>
            <option value="CHI">Chi</option>
          </select>
        </div>
        {!data && !error ? (
          <Loading />
        ) : rows.length === 0 ? (
          <div className="ds-empty">Không có khoản thu chi nào trong {label}.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Mã phiếu</th>
                  <th>Loại</th>
                  <th>Danh mục / mô tả</th>
                  <th className="num">Số tiền</th>
                  <th>Phương thức</th>
                  <th>Người tạo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v, i) => (
                  <tr key={v.id + v.code}>
                    <td className="stt">{page * 20 + i + 1}</td>
                    <td>
                      {v.link ? (
                        <Link className="strong" to={v.link}>
                          {v.code}
                        </Link>
                      ) : (
                        <span className="strong">{v.code}</span>
                      )}
                      <div className="sub">{dateTime(v.at)}</div>
                    </td>
                    <td>{v.kind === "THU" ? <Pill tone="green">Thu</Pill> : <Pill tone="red">Chi</Pill>}</td>
                    <td>
                      {v.category}
                      <div className="sub">{v.detail}</div>
                    </td>
                    <td className={`num strong`} style={{ color: v.kind === "THU" ? "var(--ds-green)" : "var(--ds-red)" }}>
                      {v.kind === "THU" ? "+" : "−"}
                      {money(v.amount)}
                    </td>
                    <td>{v.method}</td>
                    <td>{v.by ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pages page={page} totalPages={Math.max(1, Math.ceil(shown.length / 20))} total={shown.length} unit="phiếu" onPage={setPage} />}
      </section>
    </div>
  );
}

type Period = "month" | "lastMonth" | "quarter" | "year";
const PERIODS: { key: Period; label: string }[] = [
  { key: "month", label: "Tháng này" },
  { key: "lastMonth", label: "Tháng trước" },
  { key: "quarter", label: "Quý này" },
  { key: "year", label: "Năm nay" },
];

function periodRange(p: Period) {
  const now = new Date();
  let from: Date;
  let to: Date;
  if (p === "month") {
    from = monthStart();
    to = monthStart(1);
  } else if (p === "lastMonth") {
    from = monthStart(-1);
    to = monthStart();
  } else if (p === "quarter") {
    from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    to = new Date(from.getFullYear(), from.getMonth() + 3, 1);
  } else {
    from = new Date(now.getFullYear(), 0, 1);
    to = new Date(now.getFullYear() + 1, 0, 1);
  }
  const span = to.getTime() - from.getTime();
  return { from, to, prevFrom: new Date(from.getTime() - span), prevTo: from };
}

function change(now: number, before: number) {
  if (!before) return null;
  const pct = ((now - before) / before) * 100;
  return `${pct >= 0 ? "↑" : "↓"} ${Math.abs(pct).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}% so với kỳ trước`;
}

/** 18 · Báo cáo doanh thu of the website channel. */
export function DsReports() {
  const site = useWebsite();
  const [period, setPeriod] = useState<Period>("month");
  const [category, setCategory] = useState("");
  const range = useMemo(() => periodRange(period), [period]);
  const [orders, setOrders] = useState<{ now: OrderSummary[]; before: OrderSummary[] } | null>(null);
  const [byCategory, setByCategory] = useState<{ parts: Point[]; truncated: boolean; categories: string[]; lines: Map<string, Map<string, number>> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const channelId = site.data?.channelAccountId ?? null;

  useEffect(() => {
    if (!channelId) return;
    let live = true;
    setOrders(null);
    setByCategory(null);
    (async () => {
      const [now, before] = await Promise.all([
        loadOrders({ channelAccountId: channelId, from: range.from.toISOString(), to: range.to.toISOString() }),
        loadOrders({ channelAccountId: channelId, from: range.prevFrom.toISOString(), to: range.prevTo.toISOString() }),
      ]);
      if (!live) return;
      setOrders({ now, before });
      // Revenue by category needs the order lines and each SKU's category.
      const stockRows: Map<string, string> = new Map();
      let page = 0;
      let totalPages = 1;
      do {
        const batch = await api.get<StockPage>(`${BASE}/inventory/stock${query({ page, size: 200 })}`);
        batch.items.forEach((r) => stockRows.set(r.skuId, r.category ?? "Chưa phân loại"));
        totalPages = batch.totalPages;
        page += 1;
      } while (page < totalPages && page < 10);
      const countedNow = now.filter(counted);
      const full = await details(countedNow, 150);
      const perOrder = new Map<string, Map<string, number>>();
      const sums = new Map<string, number>();
      for (const o of full) {
        const m = new Map<string, number>();
        for (const l of o.lines) {
          const c = stockRows.get(l.skuId) ?? "Chưa phân loại";
          m.set(c, (m.get(c) ?? 0) + l.lineTotal);
          sums.set(c, (sums.get(c) ?? 0) + l.lineTotal);
        }
        perOrder.set(o.orderId, m);
      }
      const parts = Array.from(sums.entries())
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);
      if (live) setByCategory({ parts, truncated: countedNow.length > 150, categories: parts.map((p) => p.label), lines: perOrder });
    })().catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [channelId, range]);

  /** Revenue of an order, limited to one category when a category is chosen. */
  const value = (o: OrderSummary) => (category ? byCategory?.lines.get(o.orderId)?.get(category) ?? 0 : o.total);
  const inCategory = (o: OrderSummary) => !category || (byCategory?.lines.get(o.orderId)?.has(category) ?? false);
  const now = (orders?.now ?? []).filter(inCategory);
  const before = (orders?.before ?? []).filter(inCategory);
  const revenue = now.filter(counted).reduce((t, o) => t + value(o), 0);
  const revenueBefore = before.filter(counted).reduce((t, o) => t + o.total, 0);
  const count = now.filter(counted).length;
  const countBefore = before.filter(counted).length;
  const avg = count ? Math.round(revenue / count) : 0;
  const cancelRate = now.length ? (now.filter((o) => o.status === "CANCELLED").length / now.length) * 100 : 0;

  const points: Point[] = useMemo(() => {
    const sums = new Map<string, number>();
    const byMonth = period === "year" || period === "quarter";
    for (const o of now.filter(counted)) {
      const d = new Date(o.orderedAt);
      const k = byMonth ? `${d.getFullYear()}-${d.getMonth()}` : dayKey(d);
      sums.set(k, (sums.get(k) ?? 0) + value(o));
    }
    const out: Point[] = [];
    const d = new Date(range.from);
    const today = new Date();
    while (d < range.to && d <= today) {
      if (byMonth) {
        out.push({ label: `T${d.getMonth() + 1}`, value: sums.get(`${d.getFullYear()}-${d.getMonth()}`) ?? 0 });
        d.setMonth(d.getMonth() + 1);
      } else {
        out.push({ label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`, value: sums.get(dayKey(d)) ?? 0 });
        d.setDate(d.getDate() + 1);
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, category, byCategory, period, range]);

  const total = (byCategory?.parts ?? []).reduce((t, p) => t + p.value, 0);
  return (
    <div>
      <Head crumbs={[{ label: "Báo cáo doanh thu" }]} title="Báo cáo doanh thu" sub={`Đơn đặt trên website${site.data ? ` ${site.data.name}` : ""}; doanh thu không tính đơn đã hủy hoặc đã hoàn.`} />
      <div className="ds-card" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12 }}>
        <strong style={{ fontSize: 13 }}>Thời gian</strong>
        <div className="ds-seg" role="group" aria-label="Kỳ báo cáo">
          {PERIODS.map((p) => (
            <button type="button" key={p.key} className={period === p.key ? "active" : ""} onClick={() => setPeriod(p.key)}>
              {p.label}
            </button>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Danh mục" style={{ width: "auto", minHeight: 36 }} disabled={!byCategory}>
          <option value="">Tất cả danh mục</option>
          {(byCategory?.categories ?? []).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {!site.loading && !site.data && <NoWebsite />}
      {error && <div className="ds-alert error">{error}</div>}
      <div className="ds-stats">
        <Stat icon="wallet" label="Doanh thu" value={orders ? money(revenue) : "—"} note={!category && orders ? change(revenue, revenueBefore) : undefined} />
        <Stat icon="cart" tone="green" label="Số đơn hàng" value={orders ? num(count) : "—"} note={!category && orders ? change(count, countBefore) : undefined} />
        <Stat icon="chart" tone="amber" label="Giá trị đơn trung bình" value={orders ? money(avg) : "—"} />
        <Stat icon="alert" tone="red" label="Tỉ lệ hủy đơn" value={orders ? `${cancelRate.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%` : "—"} />
      </div>
      <div className="ds-grid-2">
        <section className="ds-card">
          <h2>Doanh thu theo {period === "year" || period === "quarter" ? "tháng" : "ngày"}</h2>
          {!site.data ? <div className="ds-empty">Chưa có website.</div> : !orders ? <Loading /> : <ColumnChart points={points} />}
        </section>
        <section className="ds-card">
          <h2>Doanh thu theo danh mục</h2>
          {!site.data ? (
            <div className="ds-empty">Chưa có website.</div>
          ) : !byCategory ? (
            <Loading />
          ) : byCategory.parts.length === 0 ? (
            <div className="ds-empty">Chưa có doanh thu trong kỳ.</div>
          ) : (
            <>
              <Donut parts={byCategory.parts} center={compact(total)} />
              <ul className="ds-legend">
                {byCategory.parts.map((p, i) => (
                  <li key={p.label}>
                    <i style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                    <span>{p.label}</span>
                    <b>{Math.round((p.value / total) * 100)}%</b>
                  </li>
                ))}
              </ul>
              {byCategory.truncated && <p className="muted small">Tính trên 150 đơn đầu tiên của kỳ.</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
