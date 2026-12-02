// Shared building blocks of the Gomika admin screens: formatting, labels, modal, pager, pickers.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { errorMessage } from "./session";
import type {
  AdjustmentReason,
  Carrier,
  ChannelType,
  IssueType,
  OrderStatus,
  Page,
  PaymentMethod,
  PaymentStatus,
  ReceiptStatus,
  Sku,
  StockLevel,
} from "./types";

export const BASE = "/api/current-business";

export function money(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value.toLocaleString("vi-VN")} ₫`;
}

export function num(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("vi-VN");
}

export function date(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
}

export function dateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
}

/** Value for an <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(value: Date) {
  const offset = value.getTimezoneOffset() * 60000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

export function query(params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function blank(value: string) {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export const CHANNEL_LABELS: Record<ChannelType, string> = {
  DIRECT: "Bán trực tiếp",
  SHOPEE: "Shopee",
  TIKTOK_SHOP: "TikTok Shop",
  WEBSITE: "Website",
  FACEBOOK_PAGE: "Facebook",
  ZALO: "Zalo",
  FILE_IMPORT: "Nhập file",
};

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: string }> = {
  PENDING: { label: "Chờ xử lý", tone: "amber" },
  SHIPPING: { label: "Đang giao", tone: "blue" },
  DELIVERED: { label: "Đã giao", tone: "teal" },
  COMPLETED: { label: "Hoàn tất", tone: "green" },
  CANCELLED: { label: "Đã hủy", tone: "gray" },
  RETURNING: { label: "Đang hoàn", tone: "red" },
  RETURNED: { label: "Đã hoàn", tone: "purple" },
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  COD: "COD (thu hộ)",
  BANK_TRANSFER: "Chuyển khoản trước",
  DEPOSIT: "Đặt cọc",
};

export const PAYMENT_STATUS: Record<PaymentStatus, string> = {
  UNPAID: "Chưa thanh toán",
  DEPOSIT_RECEIVED: "Đã nhận cọc",
  PAID: "Đã thanh toán",
};

export const CARRIERS: Record<Carrier, string> = {
  SPX: "SPX Express",
  GHN: "Giao Hàng Nhanh",
  GHTK: "Giao Hàng Tiết Kiệm",
  JT: "J&T Express",
  VIETTEL_POST: "Viettel Post",
  AHAMOVE: "Ahamove",
  SELF_DELIVERY: "Shop tự giao",
  OTHER: "Khác",
};

export const STOCK_LEVEL: Record<StockLevel, { label: string; tone: string }> = {
  OUT_OF_STOCK: { label: "Hết hàng", tone: "red" },
  LOW: { label: "Sắp hết", tone: "amber" },
  IN_STOCK: { label: "Còn hàng", tone: "green" },
};

export const ADJUSTMENT_REASONS: Record<AdjustmentReason, string> = {
  RECOUNT: "Kiểm đếm lại",
  DAMAGED: "Hàng hỏng",
  LOST: "Mất hàng",
  SAMPLE_GIFT: "Hàng mẫu, quà tặng",
  PERIODIC_COUNT: "Kiểm kê định kỳ",
  OTHER: "Khác",
};

export const RECEIPT_STATUS: Record<ReceiptStatus, { label: string; tone: string }> = {
  DRAFT: { label: "Nháp", tone: "gray" },
  COMPLETED: { label: "Đã nhập kho", tone: "green" },
  CANCELLED: { label: "Đã hủy", tone: "red" },
};

export const ISSUE_TYPES: Record<IssueType, string> = {
  THIEU_HANG: "Thiếu hàng",
  THIEU_GIA_VON: "Thiếu giá vốn",
  HOAN_THIEU_HANG: "Hoàn thiếu hàng",
  HANG_HOAN_QUA_HAN: "Hàng hoàn quá hạn",
};

export const MOVEMENT_TYPES: Record<string, string> = {
  OPENING: "Khai báo đầu kỳ",
  RESERVE: "Giữ hàng",
  RELEASE: "Nhả giữ",
  SHIP_OUT: "Xuất theo đơn",
  RETURNING: "Hàng đang hoàn",
  RETURN_RECEIVED: "Nhận hàng hoàn",
  RETURN_DAMAGED: "Hàng hoàn lỗi",
  RETURN_CANCELLED: "Hủy hoàn",
  ADJUSTMENT: "Điều chỉnh",
  PURCHASE: "Nhập hàng",
};

export const METRIC_LABELS: Record<string, string> = {
  ON_HAND: "Tồn kho",
  RESERVED: "Đang giữ",
  RETURNING: "Đang hoàn",
  DAMAGED: "Hàng lỗi",
};

export function Badge({ tone = "gray", children }: { tone?: string; children: ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function StatusPill({ status }: { status: string }) {
  return status === "ACTIVE" ? <Badge tone="green">Đang bán</Badge> : <Badge>Ngừng bán</Badge>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <div className="muted small">{sub}</div>}
      </div>
      <div className="row">{children}</div>
    </div>
  );
}

export function Alert({ message }: { message: { kind: "info" | "error"; text: string } | null }) {
  if (!message) return null;
  return <div className={`alert ${message.kind}`}>{message.text}</div>;
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Pager({ page, onPage }: { page: Page<unknown> | null; onPage: (page: number) => void }) {
  if (!page) return null;
  return (
    <div className="table-foot">
      <span>
        {num(page.totalItems)} mục{page.totalPages > 1 && ` · trang ${page.page + 1}/${page.totalPages}`}
      </span>
      {page.totalPages > 1 && (
        <span className="row">
          <button disabled={page.page === 0} onClick={() => onPage(page.page - 1)}>
            ‹ Trước
          </button>
          <button disabled={page.page + 1 >= page.totalPages} onClick={() => onPage(page.page + 1)}>
            Sau ›
          </button>
        </span>
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

/** Loads data for a screen and exposes reload, error and loading state. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await run());
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [run]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, setData, error, loading, reload };
}

/** Runs one action and reports its outcome as a message. */
export function useAction() {
  const [message, setMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ kind: "info", text: success });
      return true;
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { message, setMessage, busy, run };
}

/** Search box that looks up SKUs by code or name and returns the chosen one. */
export function SkuPicker({
  onPick,
  kind,
  placeholder = "Tìm SKU theo mã hoặc tên…",
  exclude = [],
}: {
  onPick: (sku: Sku) => void;
  kind?: "STANDARD" | "BUNDLE";
  placeholder?: string;
  exclude?: string[];
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Sku[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!open) return;
    timer.current = window.setTimeout(async () => {
      try {
        const page = await api.get<Page<Sku>>(
          `${BASE}/skus${query({ q: text.trim(), kind, status: "ACTIVE", size: 20 })}`,
        );
        setResults(page.items);
      } catch {
        setResults([]);
      }
    }, 200);
    return () => window.clearTimeout(timer.current);
  }, [text, kind, open]);

  const shown = results.filter((sku) => !exclude.includes(sku.skuId));
  return (
    <div className="picker">
      <input
        value={text}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
      />
      {open && shown.length > 0 && (
        <div className="picker-list">
          {shown.map((sku) => (
            <button
              type="button"
              key={sku.skuId}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onPick(sku);
                setText("");
                setOpen(false);
              }}
            >
              <span>
                <strong>{sku.skuCode}</strong> · {sku.name}
                {sku.kind === "BUNDLE" && <Badge tone="purple">Gói</Badge>}
              </span>
              <span className="muted">{money(sku.salePrice)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}
