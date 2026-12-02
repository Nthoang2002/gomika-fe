import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, ROLE_LABELS } from "../api";
import { useSession } from "../session";
import { BASE, initials } from "../ui";

interface NavChild {
  to?: string;
  label: string;
  show?: boolean;
  count?: number;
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
      icon: "store",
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
      icon: "share",
      label: "Kênh bán",
      children: [
        { to: "/app/channels", label: "Kênh bán hàng", show: can("CHANNEL_VIEW") },
        { label: "Theo dõi đồng bộ" },
      ],
    },
    {
      key: "products",
      icon: "tag",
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
      icon: "clipboard",
      label: "Đơn hàng",
      children: [
        { to: "/app/orders", label: "Danh sách đơn", show: can("ORDER_VIEW") },
        { to: "/app/orders/new", label: "Tạo đơn tay", show: can("ORDER_MANUAL_MANAGE") },
        { to: "/app/customers", label: "Khách hàng", show: can("ORDER_VIEW") },
        { to: "/app/issues", label: "Cần xử lý", show: can("ORDER_VIEW"), count: openIssues },
      ],
    },
    {
      key: "stock",
      icon: "box",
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
      icon: "wallet",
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
          <NavIcon name="grid" /> Tổng quan
        </NavLink>
        {visible.map((group) => (
          <SidebarGroup
            key={group.key}
            group={group}
            active={group === activeGroup}
            isActive={activeChild}
            badge={group.key === "orders" && pendingOrders > 0 && group !== activeGroup ? <span className="group-count">{pendingOrders}</span> : null}
          />
        ))}
        <div className="sidebar-foot">
          <button className="nav-item" onClick={() => void logout().then(() => navigate("/login"))}>
            <NavIcon name="logout" /> Đăng xuất
          </button>
        </div>
      </nav>
      <header className="topbar">
        <span className="crumbs">
          {activeGroup ? (
            <>
              {activeGroup.label}
              <span className="sep">›</span>
              <strong>{activePage?.label}</strong>
            </>
          ) : (
            <strong>Tổng quan</strong>
          )}
        </span>
        <span className="spacer" />
        {can("ORDER_VIEW") && (
          <button className="bell" title="Cần xử lý" onClick={() => navigate("/app/issues")}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
            {openIssues > 0 && <span className="dot">{openIssues}</span>}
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
      <button className={active ? "current" : ""} onClick={() => setOpen(!open)}>
        <NavIcon name={group.icon} />
        <span className="label">{group.label}</span>
        {badge}
        <svg className="chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined }}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="nav-children">
          {group.children.map((child) =>
            child.to ? (
              <NavLink key={child.label} to={child.to} end className={() => (isActive(child) ? "active" : "")}>
                {child.label}
                {!!child.count && <span className="child-count">{child.count}</span>}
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

const ICON_PATHS: Record<string, string[]> = {
  grid: ["M3 3h7v7H3z", "M14 3h7v7h-7z", "M14 14h7v7h-7z", "M3 14h7v7H3z"],
  store: ["M3 9l1.5-5h15L21 9", "M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z", "M5 12v8h14v-8", "M10 20v-5h4v5"],
  share: ["M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M8.6 13.5l6.8 4", "M15.4 6.5l-6.8 4"],
  tag: ["M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z", "M7.5 7.5h.01"],
  clipboard: ["M9 3h6v4H9z", "M9 5H6a1 1 0 0 0-1 1v15h14V6a1 1 0 0 0-1-1h-3", "M9 12h6", "M9 16h6"],
  box: ["M21 8 12 3 3 8v8l9 5 9-5z", "M3 8l9 5 9-5", "M12 13v8"],
  wallet: ["M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M3 7l12-4v4", "M17 13.5h.01"],
  logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "M16 17l5-5-5-5", "M21 12H9"],
};

/** Line icons of the sidebar, drawn like the design's outline set. */
function NavIcon({ name }: { name: string }) {
  return (
    <svg className="nav-ico" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {(ICON_PATHS[name] ?? []).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
