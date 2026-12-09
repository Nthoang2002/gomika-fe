import { useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, ROLE_LABELS } from "../api";
import { useSession } from "../session";
import { BASE, initials, NoticeHost } from "../ui";
import bellIcon from "../assets/figma/bell.svg";
import switchIcon from "../assets/figma/switch.svg";
import gridIcon from "../assets/figma/grid.svg";
import activeGridIcon from "../assets/figma/grid-active.svg";
import storeIcon from "../assets/figma/store.svg";
import shareIcon from "../assets/figma/share.svg";
import tagIcon from "../assets/figma/tag.svg";
import clipboardIcon from "../assets/figma/clipboard.svg";
import boxIcon from "../assets/figma/box.svg";
import walletIcon from "../assets/figma/wallet.svg";
import logoutIcon from "../assets/figma/logout.svg";
import chevronIcon from "../assets/figma/chevron.svg";
import { DEVSPORT_ADMIN_PREVIEW } from "../devsport/flag";

const navIcons = { store: storeIcon, share: shareIcon, tag: tagIcon, clipboard: clipboardIcon, box: boxIcon, wallet: walletIcon };

interface NavChild {
  to?: string;
  label: string;
  show?: boolean;
  count?: number;
}

interface NavGroup {
  key: string;
  icon: keyof typeof navIcons;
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => setMobileNavOpen(false), [location.pathname]);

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
        { to: "/app/departments", label: "Bộ phận", show: can("MEMBER_MANAGE") || can("MEMBER_INVITE") },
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
        { to: "/app/channels", label: "Kết nối kênh", show: can("CHANNEL_VIEW") },
        { to: "/app/website", label: "Website bán hàng", show: can("PRODUCT_VIEW") },
        { to: "/devsport", label: "Quản trị website (DevSport)", show: DEVSPORT_ADMIN_PREVIEW && can("PRODUCT_VIEW") },
        { to: "/app/sync", label: "Theo dõi đồng bộ", show: can("CHANNEL_VIEW") },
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
        { to: "/app/product-links", label: "Liên kết sản phẩm", show: can("PRODUCT_VIEW") },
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
        { to: "/app/purchase-receipts", label: "Nhập hàng", show: can("STOCK_VIEW") },
        { to: "/app/stock-counts", label: "Kiểm kê", show: can("STOCK_VIEW") },
        { to: "/app/adjustments", label: "Điều chỉnh tồn", show: can("STOCK_VIEW") },
        { to: "/app/opening-stock", label: "Tồn đầu kỳ", show: can("STOCK_VIEW") },
      ],
    },
    {
      key: "money",
      icon: "wallet",
      label: "Tiền & báo cáo",
      children: [
        { to: "/app/payments", label: "Thanh toán khách", show: can("ORDER_VIEW") },
        { to: "/app/settlements", label: "Quyết toán & đối soát", show: can("COST_VIEW") },
        { to: "/app/costs", label: "Chi phí & quảng cáo", show: can("COST_VIEW") },
        { to: "/app/reports", label: "Báo cáo", show: can("ORDER_VIEW") },
      ],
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
      <nav className={`sidebar${mobileNavOpen ? " mobile-open" : ""}`} aria-label="Điều hướng quản trị">
        <div className="logo">
          <span className="logo-mark">G</span> Gomika
          <button type="button" className="mobile-nav-toggle" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>
            Menu <img src={chevronIcon} alt="" />
          </button>
        </div>
        <button className="shop-switch" onClick={() => navigate("/businesses")} title="Đổi shop">
          <span className="avatar sm">{initials(business.name)}</span>
          <span className="meta">
            <div className="name">{business.name}</div>
            <div className="role">{isOwner ? "OWNER" : ROLE_LABELS[business.myRole]} · Đổi shop</div>
          </span>
          <img src={switchIcon} alt="" />
        </button>
        <NavLink end to="/app" className="nav-item">
          {({ isActive }) => (
            <>
              <img className="nav-ico" src={isActive ? activeGridIcon : gridIcon} alt="" />
              Tổng quan
            </>
          )}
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
            <img className="nav-ico" src={logoutIcon} alt="" /> Đăng xuất
          </button>
        </div>
      </nav>
      <header className="topbar">
        <span className="crumbs">
          {activeGroup ? (
            <>
              {activeGroup.label}
              <span className="sep">›</span>
              <strong>{activePage?.to === "/app/products" ? "Danh sách" : activePage?.label}</strong>
            </>
          ) : (
            <strong>Tổng quan</strong>
          )}
        </span>
        <span className="spacer" />
        {can("ORDER_VIEW") && (
          <button className="bell" title="Cần xử lý" onClick={() => navigate("/app/issues")}>
            <img src={bellIcon} alt="" />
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
      <NoticeHost />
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
      <button className={active ? "current" : ""} aria-expanded={open} onClick={() => setOpen(!open)}>
        <img className="nav-ico" src={navIcons[group.icon]} alt="" />
        <span className="label">{group.label}</span>
        {badge}
        <img className="chev" src={chevronIcon} alt="" />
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
