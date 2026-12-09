// Building blocks of the DevSport admin screens (Figma DEVSPORT > Admin).
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import type { OrderStatus, OrderSummary, Page } from "../types";
import { BASE, query, useLoad } from "../ui";
import type { WebsiteSettings } from "../pages/WebsitePage";

export const DS = "/devsport";

const paths: Record<string, ReactNode> = {
  home: <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></>,
  cart: <><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.5 12h11L21 7H6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18M16 15h2" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  chart: <path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" />,
  tag: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  alert: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>,
  truck: <><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z" /><circle cx="5.5" cy="18.5" r="2" /><circle cx="18.5" cy="18.5" r="2" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  refund: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />,
  plus: <path d="M12 5v14M5 12h14" />,
  up: <path d="M12 19V5M5 12l7-7 7 7" />,
  users: <><circle cx="9" cy="7" r="4" /><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  bolt: <path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function Head({
  crumbs,
  title,
  sub,
  badge,
  children,
}: {
  crumbs: { label: string; to?: string }[];
  title: ReactNode;
  sub?: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${typeof title === "string" ? title : crumbs[crumbs.length - 1]?.label ?? "Quản trị"} · DevSport Admin`;
  }, [title, crumbs]);
  return (
    <div className="ds-head">
      <div>
        <div className="ds-crumbs">
          <Link to={DS}>Trang chủ</Link>
          {crumbs.map((c) => (
            <span key={c.label}>
              <span className="sep">›</span>
              {c.to ? <Link to={c.to}>{c.label}</Link> : c.label}
            </span>
          ))}
        </div>
        <div className="title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Stat({
  icon,
  label,
  value,
  tone,
  note,
}: {
  icon: IconName;
  label: string;
  value: ReactNode;
  tone?: "green" | "amber" | "red" | "gray";
  note?: ReactNode;
}) {
  return (
    <div className={`ds-stat ${tone ?? ""}`}>
      <span className="ico">
        <Icon name={icon} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {note && <div className="note">{note}</div>}
      </div>
    </div>
  );
}

export function Pill({ tone, children }: { tone?: string; children: ReactNode }) {
  return <span className={`ds-pill ${tone ?? ""}`}>{children}</span>;
}

/** Notice for a feature whose backend does not exist yet; nothing below it is invented data. */
export function Soon({ title = "Sắp ra mắt", children }: { title?: string; children: ReactNode }) {
  return (
    <div className="ds-soon" role="note">
      <span className="ico">
        <Icon name="lock" />
      </span>
      <div>
        <b>{title}</b>
        <p>{children}</p>
      </div>
    </div>
  );
}

/** Table header of a locked screen: the Figma columns, with a placeholder row instead of sample rows. */
export function LockedTable({ columns, text }: { columns: string[]; text: string }) {
  return (
    <div className="ds-table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={columns.length} className="ds-locked-veil">
              <Icon name="lock" size={16} /> {text}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function Drawer({
  title,
  sub,
  onClose,
  children,
  footer,
}: {
  title: ReactNode;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div className="ds-drawer-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="ds-drawer" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <div className="ds-drawer-head">
          <div>
            {sub && <small>{sub}</small>}
            <h2>{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="ds-drawer-body">{children}</div>
        {footer && <div className="ds-drawer-foot">{footer}</div>}
      </aside>
    </div>
  );
}

export function Msg({ message }: { message: { kind: "info" | "error"; text: string } | null }) {
  if (!message) return null;
  return <div className={`ds-alert ${message.kind === "error" ? "error" : "ok"}`}>{message.text}</div>;
}

export function Loading() {
  return <div className="ds-loading">Đang tải…</div>;
}

/** Website settings of the business, or null when the website has not been created yet. */
export function useWebsite() {
  return useLoad(
    () =>
      api.get<WebsiteSettings>(`${BASE}/website`).catch((e) => {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }),
    [],
  );
}

export function NoWebsite() {
  return (
    <div className="ds-alert warn">
      Cửa hàng chưa tạo website bán hàng nên chưa có đơn website. Tạo website ở <Link to={`${DS}/settings`}>Cài đặt</Link>.
    </div>
  );
}

/** Every order of one channel since a date (page by page; website order volume is small). */
export async function loadOrders(params: { channelAccountId?: string | null; from?: string; to?: string; status?: OrderStatus }) {
  const result: OrderSummary[] = [];
  let page = 0;
  let totalPages = 1;
  do {
    const batch = await api.get<Page<OrderSummary>>(`${BASE}/orders${query({ ...params, page, size: 200 })}`);
    result.push(...batch.items);
    totalPages = batch.totalPages;
    page += 1;
  } while (page < totalPages && page < 25);
  return result;
}

/** Processing column of the DevSport order list. */
export function processing(o: { status: OrderStatus; paymentMethod: string; paymentStatus: string }) {
  switch (o.status) {
    case "PENDING":
      return o.paymentMethod === "BANK_TRANSFER" && o.paymentStatus !== "PAID"
        ? { label: "Chờ thanh toán", tone: "amber" }
        : { label: "Chờ xử lý", tone: "blue" };
    case "SHIPPING":
      return { label: "Đang giao", tone: "indigo" };
    case "DELIVERED":
      return { label: "Đã giao", tone: "green" };
    case "COMPLETED":
      return { label: "Hoàn tất", tone: "green" };
    case "CANCELLED":
      return { label: "Đã hủy", tone: "" };
    case "RETURNING":
      return { label: "Đang hoàn", tone: "purple" };
    case "RETURNED":
      return { label: "Đã hoàn", tone: "purple" };
  }
}

export function payment(o: { status: OrderStatus; paymentMethod: string; paymentStatus: string; paidAmount: number }) {
  if (o.paymentStatus === "PAID") return { label: "Đã thanh toán", tone: "green" };
  if (o.paymentStatus === "REFUNDED") return { label: "Đã hoàn tiền", tone: "" };
  if ((o.status === "CANCELLED" || o.status === "RETURNED") && o.paidAmount > 0) return { label: "Chờ hoàn tiền", tone: "red" };
  if (o.paymentStatus === "DEPOSIT_RECEIVED") return { label: "Đã thu một phần", tone: "blue" };
  if (o.paymentMethod === "BANK_TRANSFER") return { label: "Chờ thanh toán", tone: "amber" };
  return { label: "Chưa thanh toán", tone: "" };
}

export const needsRefund = (o: OrderSummary) =>
  (o.status === "CANCELLED" || o.status === "RETURNED") && o.paidAmount > 0 && o.paymentStatus !== "REFUNDED";

/** Start of the day `days - 1` days ago, in the browser's time zone. */
export function daysAgo(days: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d;
}

export function dayKey(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Orders that count as revenue: not cancelled, not returned. */
export const counted = (o: OrderSummary) => o.status !== "CANCELLED" && o.status !== "RETURNED";

export function compact(value: number) {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr`;
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000).toLocaleString("vi-VN")}k`;
  return value.toLocaleString("vi-VN");
}

/** Footer of a list: "Trang 1 · 248 sản phẩm" and numbered pages as in Figma. */
export function Pages({
  page,
  totalPages,
  total,
  unit,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  unit: string;
  onPage: (page: number) => void;
}) {
  const shown: (number | "…")[] = [];
  for (let i = 0; i < totalPages; i++) {
    if (i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1) shown.push(i);
    else if (shown[shown.length - 1] !== "…") shown.push("…");
  }
  return (
    <div className="ds-foot">
      <span>
        {totalPages > 1 ? `Trang ${page + 1} · ` : ""}
        {total.toLocaleString("vi-VN")} {unit}
      </span>
      {totalPages > 1 && (
        <span className="row" role="navigation" aria-label="Phân trang">
          <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Trang trước">
            ‹
          </button>
          {shown.map((p, i) =>
            p === "…" ? (
              <span key={`e${i}`} style={{ alignSelf: "center" }}>
                …
              </span>
            ) : (
              <button type="button" key={p} className={p === page ? "primary" : ""} onClick={() => onPage(p)} aria-current={p === page ? "page" : undefined}>
                {p + 1}
              </button>
            ),
          )}
          <button type="button" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)} aria-label="Trang sau">
            ›
          </button>
        </span>
      )}
    </div>
  );
}

export function Thumb({ src }: { src: string | null | undefined }) {
  return src ? <img className="ds-thumb" src={src} alt="" loading="lazy" /> : <span className="ds-thumb"><Icon name="image" size={16} /></span>;
}

/** kebab-case path as the storefront builds it (đ → d, accents removed). */
export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
