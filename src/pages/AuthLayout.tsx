import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import shop from "../assets/figma/auth-channel-1.svg";
import web from "../assets/figma/auth-channel-2.svg";
import lazada from "../assets/figma/auth-channel-3.svg";
import stock from "../assets/figma/auth-channel-4.svg";
import chart from "../assets/figma/auth-channel-5.svg";
import cart from "../assets/figma/auth-channel-6.svg";
import channel from "../assets/figma/auth-channel-7.svg";
import tiktok from "../assets/figma/auth-channel-8.svg";

const orbit = [
  { icon: shop, color: "#ee4d2d", x: 0, y: -131.2 },
  { icon: web, color: "#0f9f6e", x: 92.8, y: -92.8 },
  { icon: lazada, color: "#1a2fa8", x: 131.2, y: 0 },
  { icon: stock, color: "#0b7a55", x: 92.8, y: 92.8 },
  { icon: chart, color: "#14b8a6", x: 0, y: 131.2 },
  { icon: cart, color: "#7f54b3", x: -92.8, y: 92.8 },
  { icon: channel, color: "#5e8e3e", x: -131.2, y: 0 },
  { icon: tiktok, color: "#111827", x: -92.8, y: -92.8 },
];

export function AuthLayout({ search, variant = "login", children }: { search: string; variant?: "login" | "register"; children: ReactNode }) {
  return (
    <main className="auth-entry">
      <div className="auth-brand"><span className="logo-mark">G</span> Gomika</div>
      <div className={`auth-panel auth-panel-${variant}`}>
        <aside className="auth-promo">
          <h2>Nâng tầm<br />Kinh doanh Đa kênh</h2>
          <div className="auth-orbit" aria-hidden="true">
            <span className="auth-orbit-mark">G</span>
            {orbit.map(({ icon, color, x, y }, index) => (
              <span className="auth-orbit-chip" key={icon} style={{ translate: `calc(-50% + ${x}px) calc(-50% + ${y}px)` }}>
                <span style={{ background: color }}><img src={icon} alt="" /></span>
                {index === 0 && <small>new</small>}
              </span>
            ))}
          </div>
          <p>Quản lý tập trung đơn hàng, sản phẩm và tồn kho</p>
        </aside>
        <div className="auth-content">
          <span className="auth-id"><span>G</span> Gomika ID</span>
          <h1>Bắt đầu với Gomika</h1>
          <nav className="auth-tabs" aria-label="Tài khoản Gomika">
            <NavLink to={{ pathname: "/login", search }}>Đăng nhập</NavLink>
            <NavLink to={{ pathname: "/register", search }}>Đăng ký</NavLink>
          </nav>
          {children}
        </div>
      </div>
    </main>
  );
}
