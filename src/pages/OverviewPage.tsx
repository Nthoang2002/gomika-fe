import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { errorMessage, useSession } from "../session";
import type { ChannelType, OrderSummary, Page, ProductSummary, StockPage, WarehouseDetail } from "../types";
import { BASE, CHANNEL_LABELS, downloadCsv, initials, money, num, PageHead, query, useLoad } from "../ui";
import refreshIcon from "../assets/figma/overview-refresh.svg";
import closedIcon from "../assets/figma/overview-closed.svg";
import returnIcon from "../assets/figma/overview-return.svg";
import stockIcon from "../assets/figma/overview-stock.svg";

const dayMs = 86_400_000;
const channelTypes: ChannelType[] = ["SHOPEE", "WEBSITE", "TIKTOK_SHOP", "FACEBOOK_PAGE", "ZALO", "DIRECT", "FILE_IMPORT"];
const channelInitials = ["S", "W", "T", "F", "Z", "D", "I"];
const channelColors = ["#ee4d2d", "#0f9f6e", "#111827", "#1877f2", "#0068ff", "#0b7a55", "#5b6762"];
const dateLabel = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const closed = (order: OrderSummary) => order.status === "DELIVERED" || order.status === "COMPLETED";
const returning = (order: OrderSummary) => order.status === "RETURNING" || order.status === "RETURNED";
const sum = (orders: OrderSummary[]) => orders.reduce((total, order) => total + order.total, 0);

export function OverviewPage({ title = "Tổng quan", tabs }: { title?: string; tabs?: ReactNode } = {}) {
  const { business, can } = useSession();
  const timezone = business?.timezone ?? "Asia/Ho_Chi_Minh";
  const [period, setPeriod] = useState(7);
  const [channel, setChannel] = useState<ChannelType | "">("");
  const [chart, setChart] = useState<"daily" | "channels" | "status">("daily");
  const [anchor, setAnchor] = useState(Date.now);
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const canSeeOrders = can("ORDER_VIEW");
  const canSeeStock = can("STOCK_VIEW");
  const canSeeProducts = can("PRODUCT_VIEW");
  const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, dateStyle: "short" });
  const earliest = dateFormat.format(anchor - (period - 1) * dayMs);
  const today = dateFormat.format(anchor);
  const stock = useLoad(() => canSeeStock ? api.get<StockPage>(`${BASE}/inventory/stock?status=ACTIVE&size=1`) : Promise.resolve(null), [canSeeStock]);
  const low = useLoad(() => canSeeStock ? api.get<StockPage>(`${BASE}/inventory/stock?level=LOW&status=ACTIVE&size=6`) : Promise.resolve(null), [canSeeStock]);
  const warehouses = useLoad(() => canSeeStock ? api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`) : Promise.resolve(null), [canSeeStock]);
  const products = useLoad(() => canSeeProducts ? api.get<Page<ProductSummary>>(`${BASE}/products?size=1`) : Promise.resolve(null), [canSeeProducts]);

  useEffect(() => {
    if (!canSeeOrders) return;
    let current = true;
    setOrders(null);
    setOrdersError(null);
    async function loadOrders() {
      // Include the UTC day before the local start and filter the exact local dates below.
      const from = new Date(Date.parse(earliest) - dayMs).toISOString();
      const result = new Map<string, OrderSummary>();
      let page = 0;
      let totalPages: number;
      do {
        const batch = await api.get<Page<OrderSummary>>(`${BASE}/orders${query({ from, page, size: 200 })}`);
        if (!current) return;
        batch.items.forEach((order) => result.set(order.orderId, order));
        totalPages = batch.totalPages;
        page += 1;
      } while (page < totalPages);
      const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, dateStyle: "short" });
      const rangeOrders = Array.from(result.values()).filter((order) => {
        const day = dayFormat.format(new Date(order.orderedAt));
        return day >= earliest && day <= today;
      });
      if (current) setOrders(rangeOrders);
    }
    void loadOrders().catch((error: unknown) => {
      if (current) setOrdersError(errorMessage(error));
    });
    return () => { current = false; };
  }, [anchor, business?.businessId, canSeeOrders, earliest, today, timezone]);

  const filtered = (orders ?? []).filter((order) => !channel || order.channelType === channel);
  const closedOrders = filtered.filter(closed);
  const returns = filtered.filter(returning);
  const todayOrders = filtered.filter((order) => dateFormat.format(new Date(order.orderedAt)) === today);
  const todayClosed = todayOrders.filter(closed);
  const displayedChannels = channelTypes.slice(0, 5).concat(channelTypes.slice(5).filter((type) => orders?.some((order) => order.channelType === type)));
  const perChannel = displayedChannels.filter((type) => !channel || type === channel).map((type) => {
    const channelOrders = filtered.filter((order) => order.channelType === type);
    return { type, orders: channelOrders.filter(closed), today: todayClosed.filter((order) => order.channelType === type) };
  });
  const dailyRevenue = new Map<string, number>();
  closedOrders.forEach((order) => {
    const day = dateFormat.format(new Date(order.orderedAt));
    dailyRevenue.set(day, (dailyRevenue.get(day) ?? 0) + order.total);
  });
  const days = Array.from({ length: period }, (_, index) => dateFormat.format(anchor - (period - 1 - index) * dayMs));
  const bars = chart === "daily"
    ? days.map((day) => ({ label: dateLabel(day), value: dailyRevenue.get(day) ?? 0 }))
    : chart === "channels"
      ? perChannel.map(({ type, orders: items }) => ({ label: CHANNEL_LABELS[type], value: sum(items) }))
      : [
        { label: "Đơn chốt", value: closedOrders.length },
        { label: "Đơn hoàn", value: returns.length },
        { label: "Đơn hủy", value: filtered.filter((order) => order.status === "CANCELLED").length },
      ];
  const hourFormat = new Intl.DateTimeFormat("vi", { timeZone: timezone, hour: "numeric", hourCycle: "h23" });
  const hourlyRevenue = Array<number>(24).fill(0);
  todayClosed.forEach((order) => {
    const hour = Number(hourFormat.formatToParts(new Date(order.orderedAt)).find(({ type }) => type === "hour")?.value ?? 0);
    hourlyRevenue[hour] += order.total;
  });
  const totals = stock.data?.totals;
  const setup = [
    { show: products.data?.totalItems === 0 && can("PRODUCT_MANAGE"), label: "Thêm sản phẩm và SKU", to: "/app/products" },
    { show: warehouses.data?.length && !warehouses.data.some((warehouse) => warehouse.openingLocked) && can("OPENING_STOCK_DECLARE"), label: "Khai báo tồn đầu kỳ", to: "/app/opening-stock" },
    { show: orders?.length === 0 && can("ORDER_MANUAL_MANAGE"), label: "Tạo đơn tay", to: "/app/orders/new" },
  ].filter((step) => step.show);

  return (
    <div className="overview">
      <PageHead title={title}>
        {canSeeOrders && (
          <button disabled={!orders?.length} onClick={() => downloadCsv("tong-quan.csv", [
            ["Ngày", "Doanh thu đơn chốt"],
            ...days.map((day) => [day, dailyRevenue.get(day) ?? 0]),
          ])}>Xuất Excel</button>
        )}
      </PageHead>
      {tabs}
      <div className="overview-filters">
        {canSeeOrders && (
          <>
            <span>Khoảng thời gian</span>
            <select aria-label="Khoảng thời gian" value={period} onChange={(event) => setPeriod(Number(event.target.value))}>
              <option value={7}>7 ngày qua</option>
              <option value={30}>30 ngày qua</option>
            </select>
            <select aria-label="Kênh bán" value={channel} onChange={(event) => setChannel(event.target.value as ChannelType | "")}>
              <option value="">Tất cả kênh</option>
              {displayedChannels.map((type) => <option key={type} value={type}>{CHANNEL_LABELS[type]}</option>)}
            </select>
          </>
        )}
        <button onClick={() => { setAnchor(Date.now()); void stock.reload(); void low.reload(); }}><img src={refreshIcon} alt="" /> Tải lại</button>
      </div>
      {(ordersError || stock.error || low.error) && <div className="alert error">{ordersError || stock.error || low.error}</div>}
      <div className="overview-kpis">
        {canSeeOrders && (
          <>
            <Kpi title="Tổng hàng chốt" icon={closedIcon} color="#0f9f6e">
              <Metric label="Tổng tiền" value={orders ? money(sum(closedOrders)) : "—"} tone="green-text" />
              <Metric label="Số lượng" value={orders ? num(closedOrders.length) : "—"} />
            </Kpi>
            <Kpi title="Tổng hàng hoàn" icon={returnIcon} color="#e8833a">
              <Metric label="Tổng tiền" value={orders ? money(sum(returns)) : "—"} tone="overview-return" />
              <Metric label="Số lượng" value={orders ? num(returns.length) : "—"} />
            </Kpi>
          </>
        )}
        {canSeeStock && (
          <Kpi title="Có thể bán" icon={stockIcon} color="#2f6fed" count={totals?.available}>
            <Metric label="Tồn theo giá vốn" value={money(totals?.stockValue)} />
            <Metric label="Đang giữ cho đơn" value={totals ? num(totals.reserved) : "—"} />
            {!!low.data?.totalItems && <Link className="overview-stock-warning" to="/app/stock?level=LOW&status=ACTIVE">Cần nhập thêm: {num(low.data.totalItems)} SKU</Link>}
          </Kpi>
        )}
      </div>
      {canSeeOrders && (
        <>
          <div className="overview-columns">
            <section className="overview-card overview-history">
              <div className="overview-channels">
                <div>
                  <strong><span className="overview-channel-icon">Σ</span> Tổng cộng</strong>
                  <b>{orders ? money(sum(closedOrders)) : "—"}</b>
                  <small>{orders ? num(closedOrders.length) : "—"} đơn chốt</small>
                </div>
                {perChannel.map(({ type, orders: items }) => (
                  <div key={type}>
                    <strong><ChannelIcon type={type} /> {CHANNEL_LABELS[type]}</strong>
                    <b>{orders ? money(sum(items)) : "—"}</b>
                    <small>{orders ? num(items.length) : "—"} đơn chốt</small>
                  </div>
                ))}
              </div>
              <div className="overview-history-chart">
                <div className="segmented" aria-label="Biểu đồ đơn hàng">
                  <button className={chart === "daily" ? "active" : ""} onClick={() => setChart("daily")}>Tổng quan</button>
                  <button className={chart === "channels" ? "active" : ""} onClick={() => setChart("channels")}>Nguồn đơn</button>
                  <button className={chart === "status" ? "active" : ""} onClick={() => setChart("status")}>Trạng thái</button>
                </div>
                {!orders && !ordersError ? <p className="muted" role="status">Đang tải đơn hàng…</p> : <BarChart bars={bars} />}
              </div>
            </section>
            <section className="overview-card overview-today">
              <h2>Kinh doanh hôm nay · {dateLabel(today)}</h2>
              <div className="overview-today-metrics">
                <Metric label="Doanh thu" value={orders ? money(sum(todayClosed)) : "—"} />
                <Metric label="Đơn chốt" value={orders ? num(todayClosed.length) : "—"} />
              </div>
              <BarChart bars={hourlyRevenue.map((value, hour) => ({ value, label: `${hour}h` }))} compact />
              <div className="overview-today-metrics details">
                <Metric label="Đơn tạo mới" value={orders ? num(todayOrders.length) : "—"} />
                <Metric label="Đơn hủy" value={orders ? num(todayOrders.filter((order) => order.status === "CANCELLED").length) : "—"} />
                <Metric label="Đơn chốt" value={orders ? num(todayClosed.length) : "—"} />
                <Metric label="Chờ thanh toán" value={orders ? num(todayOrders.filter((order) => order.status !== "CANCELLED" && order.paymentStatus !== "PAID").length) : "—"} />
                <Metric label="Số khách hàng" value={orders ? num(new Set(todayOrders.map((order) => order.customerPhone).filter(Boolean)).size) : "—"} />
              </div>
              <div className="overview-today-channels">
                {perChannel.map(({ type, today: items }) => (
                  <div key={type}><strong><ChannelIcon type={type} /> {CHANNEL_LABELS[type]}</strong><small>{orders ? num(items.length) : "—"} đơn</small><b>{orders ? money(sum(items)) : "—"}</b></div>
                ))}
              </div>
            </section>
          </div>
          <section className="overview-card overview-table">
            <h2>Theo gian hàng</h2>
            <table>
              <thead><tr><th>Gian hàng</th><th className="num">Doanh thu</th><th className="num">Đơn chốt</th><th className="num">Giá trị trung bình</th></tr></thead>
              <tbody>{perChannel.map(({ type, orders: items }) => <tr key={type}>
                <td className="strong">{CHANNEL_LABELS[type]}</td>
                <td className="num">{orders ? money(sum(items)) : "—"}</td>
                <td className="num">{orders ? num(items.length) : "—"}</td>
                <td className="num">{items.length ? money(sum(items) / items.length) : "—"}</td>
              </tr>)}</tbody>
            </table>
          </section>
        </>
      )}
      {canSeeStock && (
        <section className="overview-card overview-table overview-stock">
          <div className="row-between"><h2>Sắp hết hàng</h2><Link to="/app/stock?level=LOW&status=ACTIVE">Mở Tồn kho</Link></div>
          {low.data?.items.length ? <table>
            <thead><tr><th>Sản phẩm</th><th className="num">Tồn kho</th><th className="num">Có thể bán</th><th className="num">Đã bán 7 ngày</th></tr></thead>
            <tbody>{low.data.items.map((item) => <tr key={item.skuId}>
              <td><div className="cell-main"><span className="thumb">{initials(item.productName ?? item.name)}</span><span><strong>{item.productName ?? item.name}</strong><small className="muted block">{item.skuCode}</small></span></div></td>
              <td className="num">{num(item.onHand)}</td><td className="num">{num(item.available)}</td><td className="num">{num(item.soldLast7Days)}</td>
            </tr>)}</tbody>
          </table> : <p className="muted">{low.loading ? "Đang tải tồn kho…" : "Chưa có SKU sắp hết hàng."}</p>}
        </section>
      )}
      {setup.length > 0 && (
        <section className="card">
          <h2>Bắt đầu với Gomika</h2>
          {setup.map((step) => <div className="list-row" key={step.to}><Link to={step.to}>{step.label}</Link></div>)}
        </section>
      )}
    </div>
  );
}

function Kpi({ title, icon, color, count, children }: { title: string; icon: string; color: string; count?: number; children: ReactNode }) {
  return (
    <section className="overview-card overview-kpi">
      <h2><span style={{ background: color }}><img src={icon} alt="" /></span>{title}{count !== undefined && <b>{num(count)}</b>}</h2>
      <div className="overview-kpi-metrics">{children}</div>
    </section>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <div className="overview-metric"><small>{label}</small><strong className={tone}>{value}</strong></div>;
}

function ChannelIcon({ type }: { type: ChannelType }) {
  const index = channelTypes.indexOf(type);
  return <span aria-hidden="true" className="overview-channel-icon" style={{ background: channelColors[index] }}>{channelInitials[index]}</span>;
}

function BarChart({ bars, compact = false }: { bars: { label: string; value: number }[]; compact?: boolean }) {
  const max = Math.max(1, ...bars.map(({ value }) => value));
  return (
    <div className={`overview-bars ${compact ? "compact" : ""}`} style={{ gridTemplateColumns: `repeat(${Math.max(1, bars.length)}, minmax(0, 1fr))` }}>
      {bars.map(({ label, value }, index) => (
        <div className="overview-bar" key={label} aria-label={`${label} · ${num(value)}`}>
          <div className="overview-bar-track">
            {value > 0 && <span title={num(value)} style={{ height: `${Math.max(1, value / max * 100)}%` }}>
              {!compact && bars.length < 10 && <small>{new Intl.NumberFormat("vi", { notation: "compact", maximumFractionDigits: 1 }).format(value)}</small>}
            </span>}
          </div>
          <small>{(!compact || index % 3 === 0) && (bars.length <= 10 || index % 3 === 0) ? label : "\u00a0"}</small>
        </div>
      ))}
    </div>
  );
}
