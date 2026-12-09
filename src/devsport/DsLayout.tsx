import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useSession } from "../session";
import { initials, NoticeHost } from "../ui";
import { DS, Icon, type IconName } from "./kit";
import "./devsport.css";

interface Item {
  to: string;
  label: string;
  end?: boolean;
  soon?: boolean;
  show?: boolean;
}

const ROLE_SHORT: Record<string, string> = {
  OWNER: "Admin",
  MANAGER: "Quản lý",
  OPERATOR: "Vận hành",
  ACCOUNTANT: "Kế toán",
  CUSTOMER_SERVICE: "CSKH",
};

/** Shell of the DevSport admin: navy sidebar grouped as in Figma, white top bar with the Gomika badge. */
export function DsLayout() {
  const { me, business, logout, can } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [checkedAt, setCheckedAt] = useState(() => new Date());

  useEffect(() => {
    setOpen(false);
    setCheckedAt(new Date());
  }, [location.pathname]);

  if (!business || !me) return null;

  const sections: { label: string; icon: IconName; items: Item[] }[] = [
    {
      label: "Quản lý hàng hóa",
      icon: "box",
      items: [
        { to: `${DS}/products`, label: "Sản phẩm", show: can("PRODUCT_VIEW") },
        { to: `${DS}/categories`, label: "Danh mục", show: can("PRODUCT_VIEW") },
        { to: `${DS}/stock`, label: "Tồn kho", show: can("STOCK_VIEW") },
      ],
    },
    { label: "Bán hàng", icon: "cart", items: [{ to: `${DS}/orders`, label: "Đơn hàng", show: can("ORDER_VIEW") }] },
    {
      label: "Website",
      icon: "globe",
      items: [
        { to: `${DS}/banners`, label: "Banner trang chủ", soon: true },
        { to: `${DS}/featured-categories`, label: "Danh mục nổi bật", soon: true },
        { to: `${DS}/flash-sale`, label: "Flash Sale", soon: true },
        { to: `${DS}/best-sellers`, label: "Sản phẩm bán chạy", show: can("STOCK_VIEW") },
        { to: `${DS}/posts`, label: "Bài viết & tin tức", soon: true },
        { to: `${DS}/seo`, label: "SEO", show: can("PRODUCT_VIEW") },
      ],
    },
    {
      label: "Tài chính",
      icon: "wallet",
      items: [
        { to: `${DS}/cashbook`, label: "Thu chi", show: can("ORDER_VIEW") },
        { to: `${DS}/reports`, label: "Báo cáo", show: can("ORDER_VIEW") },
      ],
    },
    {
      label: "Hệ thống",
      icon: "gear",
      items: [
        { to: `${DS}/users`, label: "Người dùng", show: can("MEMBER_INVITE") || can("MEMBER_MANAGE") },
        { to: `${DS}/settings`, label: "Cài đặt" },
      ],
    },
  ];

  async function signOut() {
    await logout();
    navigate(`${DS}/login`, { replace: true });
  }

  const p = (n: number) => String(n).padStart(2, "0");
  return (
    <div className="ds ds-shell">
      <aside className={`ds-side ${open ? "open" : ""}`} aria-label="Menu quản trị">
        <Link to={DS} className="ds-logo" aria-label="DevSport · Tổng quan">
          <span className="ds-wordmark" />
        </Link>
        <nav>
          <NavLink to={DS} end className="ds-link">
            <Icon name="home" size={16} /> Tổng quan
          </NavLink>
          {sections.map((section) => {
            const items = section.items.filter((i) => i.show !== false);
            if (items.length === 0) return null;
            return (
              <div key={section.label}>
                <div className="ds-sec">
                  <Icon name={section.icon} size={13} />
                  {section.label}
                </div>
                {items.map((item) => (
                  <NavLink key={item.to} to={item.to} className="ds-link">
                    <span className="lbl">{item.label}</span>
                    {item.soon && <span className="soon-dot">Sắp có</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="ds-side-foot">
          <Link className="ds-link" to="/app">
            <Icon name="box" size={16} /> Mở Gomika
          </Link>
          <button type="button" className="ds-link" onClick={() => void signOut()}>
            <Icon name="logout" size={16} /> Đăng xuất
          </button>
        </div>
      </aside>
      <div className={`ds-scrim ${open ? "open" : ""}`} onClick={() => setOpen(false)} />
      <header className="ds-top">
        <button type="button" className="ds-burger" aria-label="Mở menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
        <span className="spacer" />
        <span className="ds-sync" title="Sản phẩm, tồn kho và đơn hàng đọc trực tiếp từ Gomika">
          Gomika<span className="long"> · cập nhật {p(checkedAt.getHours())}:{p(checkedAt.getMinutes())}</span>
        </span>
        <div className="ds-user">
          <span className="ds-avatar">{initials(me.fullName || me.email)}</span>
          <div className="meta">
            <b>{me.fullName || me.email}</b>
            <small>{ROLE_SHORT[business.myRole] ?? business.myRole}</small>
          </div>
        </div>
      </header>
      <main className="ds-main">
        <Outlet />
      </main>
      <NoticeHost />
    </div>
  );
}
