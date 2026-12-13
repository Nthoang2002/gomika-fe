// Thin client for the Gomika backend: session cookie + CSRF header, ApiError mapping.

export type Role = "OWNER" | "MANAGER" | "OPERATOR" | "ACCOUNTANT" | "CUSTOMER_SERVICE";

export interface Me {
  userId: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
}

export interface BusinessSummary {
  businessId: string;
  name: string;
  slug: string;
  status: string;
  role: Role;
  timezone: string;
  currency: string;
  lastAccessedAt: string | null;
}

export interface BusinessProfile {
  businessId: string;
  name: string;
  slug: string;
  status: string;
  timezone: string;
  currency: string;
  contactPhone: string | null;
  contactEmail: string | null;
  address: string | null;
  createdAt: string;
  myRole: Role;
  myPermissions: string[];
}

export interface Member {
  userId: string;
  email: string;
  fullName: string;
  role: Role;
  status: "ACTIVE" | "INACTIVE";
  joinedAt: string;
  invitedByName: string | null;
  deactivatedReason: string | null;
}

export interface Invitation {
  invitationId: string;
  email: string;
  role: Role;
  note: string | null;
  status: string;
  deliveryStatus: "SENT" | "FAILED";
  expiresAt: string;
  createdAt: string;
  invitedByName: string | null;
}

export interface InviteResult {
  email: string;
  outcome: "INVITED" | "ALREADY_MEMBER" | "ALREADY_PENDING";
  invitationId: string | null;
  deliveryStatus: "SENT" | "FAILED" | null;
  acceptUrl: string | null;
}

export interface MyInvitation {
  invitationId: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  role: Role;
  invitedByName: string | null;
  expiresAt: string;
}

export interface RolePermissions {
  role: Role;
  readOnly: boolean;
  activeMemberCount: number;
  permissions: { code: string; group: string; enabled: boolean; defaultEnabled: boolean }[];
}

export interface AuditLog {
  id: string;
  createdAt: string;
  category: "ACTIVITY" | "SECURITY";
  action: string;
  outcome: "SUCCESS" | "DENIED" | "FAILED";
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  targetType: string | null;
  targetId: string | null;
  before: string | null;
  after: string | null;
  ipAddress: string | null;
}

export interface Warehouse {
  warehouseId: string;
  name: string;
  isDefault: boolean;
  address: string | null;
  status: string;
}

export interface ChannelAccount {
  channelAccountId: string;
  channelType: string;
  name: string;
  status: string;
}

export type InvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "REVOKED" | "EXPIRED";

/** Public preview of an invitation link (POST /api/invitations/lookup). */
export interface InvitationPreview {
  email: string;
  businessName: string;
  role: Role;
  invitedByName: string | null;
  expiresAt: string;
  status: InvitationStatus;
  /** NONE: register with the invited email; UNVERIFIED: verify OTP; EXISTS: sign in. */
  account: "NONE" | "UNVERIFIED" | "EXISTS";
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let csrf: { headerName: string; token: string } | null = null;

/** The backend rotates the CSRF token after login, logout and password reset. */
export function resetCsrf() {
  csrf = null;
}

async function ensureCsrf() {
  if (!csrf) {
    const response = await fetch("/api/auth/csrf", { credentials: "same-origin" });
    if (!response.ok) throw await toError(response);
    const body = await response.json();
    csrf = { headerName: body.headerName, token: body.token };
  }
  return csrf;
}

async function toError(response: Response): Promise<ApiError> {
  try {
    const body = await response.json();
    return new ApiError(response.status, body.code ?? "UNKNOWN", body.message ?? response.statusText);
  } catch {
    return new ApiError(response.status, "UNKNOWN", `Lỗi ${response.status}`);
  }
}

async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": "vi" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = await ensureCsrf();
    headers[token.headerName] = token.token;
  }
  const response = await fetch(path, {
    method,
    headers,
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await toError(response);
    // A stale CSRF token is reported as FORBIDDEN; refresh once and retry.
    if (retry && method !== "GET" && error.code === "FORBIDDEN") {
      resetCsrf();
      return request(method, path, body, false);
    }
    throw error;
  }
  if (response.status === 204 || response.headers.get("Content-Length") === "0") {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
};

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Chủ cửa hàng (OWNER)",
  MANAGER: "Quản lý",
  OPERATOR: "Vận hành",
  ACCOUNTANT: "Kế toán",
  CUSTOMER_SERVICE: "Chăm sóc khách hàng",
};

export const PERMISSION_LABELS: Record<string, string> = {
  BUSINESS_VIEW: "Xem thông tin cửa hàng",
  BUSINESS_UPDATE: "Sửa thông tin cửa hàng",
  MEMBER_INVITE: "Mời thành viên",
  MEMBER_MANAGE: "Đổi vai trò, vô hiệu thành viên",
  AUDIT_LOG_VIEW: "Xem nhật ký thao tác",
  CHANNEL_CONNECT: "Kết nối, ngắt kết nối gian hàng",
  CHANNEL_CONFIGURE: "Cấu hình kho mặc định, chiều đồng bộ",
  CHANNEL_VIEW: "Xem trạng thái kết nối, nhật ký đồng bộ",
  CHANNEL_SYNC: "Đồng bộ thủ công, nhập file",
  PRODUCT_VIEW: "Xem sản phẩm",
  PRODUCT_MANAGE: "Tạo, sửa sản phẩm và SKU",
  SKU_MAPPING_MANAGE: "Ghép SKU, SKU gói",
  COST_UPDATE: "Sửa giá vốn",
  STOCK_VIEW: "Xem tồn kho",
  OPENING_STOCK_DECLARE: "Khai báo tồn đầu kỳ",
  STOCK_ADJUST: "Điều chỉnh tồn thủ công",
  ORDER_VIEW: "Xem danh sách, chi tiết đơn",
  ORDER_MANUAL_MANAGE: "Tạo, sửa, hủy đơn tay; ghi nhận giao hàng",
  RETURN_CONFIRM: "Xác nhận nhận hàng hoàn",
  ISSUE_PROCESS: "Xử lý danh sách cần xử lý",
  CASH_VOUCHER_VIEW: "Xem phiếu thu/chi",
  CASH_VOUCHER_CREATE: "Lập phiếu thu/chi",
  CASH_VOUCHER_VOID: "Hủy phiếu thu/chi",
  COST_VIEW: "Xem giá vốn",
  BUYER_CONTACT_VIEW: "Xem thông tin liên hệ người mua",
};

export const GROUP_LABELS: Record<string, string> = {
  BUSINESS_AND_MEMBERS: "Cửa hàng và thành viên",
  CHANNELS: "Kênh bán",
  PRODUCTS_AND_PRICES: "Sản phẩm và giá",
  INVENTORY: "Tồn kho",
  ORDERS: "Đơn hàng",
  SENSITIVE_DATA: "Dữ liệu nhạy cảm",
};

export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN");
}
