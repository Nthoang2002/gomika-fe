import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, ROLE_LABELS } from "../api";
import { useSession } from "../session";
import { BASE, initials } from "../ui";

interface NavChild {
  to?: string;
  label: string;
  show?: boolean;
}

interface NavGroup {
  key: string;
  icon: string;
  label: string;
  children: NavChild[];
}

/** Sidebar of the Gomika design: groups that fold open, the active page in green. */
export function AppLayout() {
  const { me, business, logout, can } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [openIssues, setOpenIssues] = useState(0);
  const [pendingOrders, setPendingOrders] = useState(0);

  useEffect(() => {
    if (!business || !can("ORDER_VIEW")) return;
    api
      .get<{ byStatus: Record<string, number>; openIssues: number }>(`${BASE}/orders/counts`)
      .then((counts) => {
        setOpenIssues(counts.openIssues);
        setPendingOrders(counts.byStatus.PENDING ?? 0);
      })
      .catch(() => undefined);
  }, [business, can, location.pathname]);

  if (!business) return null;
  const isOwner = business.myRole === "OWNER";

  const groups: NavGroup[] = [
    {
      key: "shop",
      icon: "⚙",
      label: "Shop & người dùng",
      children: [
        { to: "/app/members", label: "Nhân viên", show: can("MEMBER_INVITE") || can("MEMBER_MANAGE") },
        { label: "Bộ phận" },
        { to: "/app/roles", label: isOwner ? "Vai trò & quyền" : "Quyền của tôi" },
        { to: "/app/business", label: "Thông tin shop" },
        { to: "/app/warehouses", label: "Kho hàng", show: can("STOCK_VIEW") },
        { to: "/app/audit", label: "Nhật ký thao tác", show: can("AUDIT_LOG_VIEW") },
      ],
    },
    {
      key: "channels",
      icon: "⇄",
      label: "Kênh bán",
      children: [
        { to: "/app/channels", label: "Kênh bán hàng", show: can("CHANNEL_VIEW") },
        { label: "Theo dõi đồng bộ" },
      ],
    },
    {
      key: "products",
      icon: "◇",
      label: "Sản phẩm",
      children: [
        { to: "/app/products", label: "Sản phẩm", show: can("PRODUCT_VIEW") },
        { to: "/app/categories", label: "Danh mục", show: can("PRODUCT_VIEW") },
        { to: "/app/suppliers", label: "Nhà cung cấp", show: can("STOCK_VIEW") },
        { label: "Liên kết sản phẩm" },
        { to: "/app/bundles", label: "SKU gói", show: can("PRODUCT_VIEW") },
      ],
    },
    {
      key: "orders",
      icon: "▤",
      label: "Đơn hàng",
      children: [
        { to: "/app/orders", label: "Danh sách đơn", show: can("ORDER_VIEW") },
        { to: "/app/orders/new", label: "Tạo đơn tay", show: can("ORDER_MANUAL_MANAGE") },
        { to: "/app/customers", label: "Khách hàng", show: can("ORDER_VIEW") },
        { to: "/app/issues", label: "Cần xử lý", show: can("ORDER_VIEW") },
      ],
    },
    {
      key: "stock",
      icon: "▦",
      label: "Kho & nhập hàng",
      children: [
        { to: "/app/stock", label: "Tồn kho", show: can("STOCK_VIEW") },
        { to: "/app/purchase-receipts", label: "Phiếu nhập hàng", show: can("STOCK_VIEW") },
        { to: "/app/adjustments", label: "Điều chỉnh tồn", show: can("STOCK_VIEW") },
        { to: "/app/opening-stock", label: "Tồn đầu kỳ", show: can("STOCK_VIEW") },
      ],
    },
    {
      key: "money",
      icon: "₫",
      label: "Tiền & báo cáo",
      children: [{ label: "Doanh thu" }, { label: "Lợi nhuận" }, { label: "Đối soát COD" }],
    },
  ];

  const visible = groups
    .map((group) => ({ ...group, children: group.children.filter((child) => child.show !== false) }))
    .filter((group) => group.children.length > 0);
  const activeChild = (child: NavChild) =>
    !!child.to &&
    (location.pathname === child.to ||
      (location.pathname.startsWith(child.to + "/") && !(child.to === "/app/orders" && location.pathname === "/app/orders/new")));
  const activeGroup = visible.find((group) => group.children.some(activeChild));
  const activePage = activeGroup?.children.find(activeChild);

  return (
    <div className="shell">
      <nav className="sidebar">
        <div className="logo">
          <span className="logo-mark">G</span> Gomika
        </div>
        <button className="shop-switch" onClick={() => navigate("/businesses")} title="Đổi shop">
          <span className="avatar sm">{initials(business.name)}</span>
          <span className="meta">
            <div className="name">{business.name}</div>
            <div className="role">{ROLE_LABELS[business.myRole]} · Đổi shop</div>
          </span>
          <span className="muted">⇅</span>
        </button>
        <NavLink end to="/app" className="nav-item">
          <span className="nav-ico">⌂</span> Tổng quan
        </NavLink>
        {visible.map((group) => (
          <SidebarGroup
            key={group.key}
            group={group}
            active={group === activeGroup}
            isActive={activeChild}
            badge={
              group.key === "orders" && (pendingOrders > 0 || openIssues > 0) ? (
                <span className={`nav-count ${openIssues > 0 ? "alert-dot" : ""}`}>{pendingOrders || openIssues}</span>
              ) : null
            }
          />
        ))}
        <div className="sidebar-foot">
          <button className="nav-item" onClick={() => void logout().then(() => navigate("/login"))}>
            <span className="nav-ico">⎋</span> Đăng xuất
          </button>
        </div>
      </nav>
      <header className="topbar">
        <span className="crumbs">
          {activeGroup ? (
            <>
              {activeGroup.label} / <strong>{activePage?.label}</strong>
            </>
          ) : (
            <strong>Tổng quan</strong>
          )}
        </span>
        <span className="spacer" />
        {can("ORDER_VIEW") && (
          <button className="bell" title="Cần xử lý" onClick={() => navigate("/app/issues")}>
            🔔{openIssues > 0 && <span className="dot">{openIssues}</span>}
          </button>
        )}
        <span className="plan-badge">Bản v1</span>
        <span className="user-chip">
          <span className="avatar sm round">{initials(me?.fullName ?? "?")}</span>
          {me?.fullName}
        </span>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

function SidebarGroup({
  group,
  active,
  badge,
  isActive,
}: {
  group: NavGroup;
  active: boolean;
  badge: ReactNode;
  isActive: (child: NavChild) => boolean;
}) {
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  return (
    <div className="nav-group">
      <button className={open ? "open" : ""} onClick={() => setOpen(!open)}>
        <span className="nav-ico">{group.icon}</span>
        {group.label}
        {badge}
        <span className="chev">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="nav-children">
          {group.children.map((child) =>
            child.to ? (
              <NavLink key={child.label} to={child.to} end className={() => (isActive(child) ? "active" : "")}>
                {child.label}
              </NavLink>
            ) : (
              <span key={child.label} className="soon" title="Sắp có">
                {child.label}
              </span>
            ),
          )}
        </div>
      )}
    </div>
  );
}
