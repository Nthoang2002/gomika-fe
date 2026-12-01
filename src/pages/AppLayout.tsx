import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { ROLE_LABELS } from "../api";
import { useSession } from "../session";

export function AppLayout() {
  const { me, business, logout, can } = useSession();
  const navigate = useNavigate();
  if (!business) return null;
  const isOwner = business.myRole === "OWNER";

  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">Gomika</span>
        <button className="business-switch" onClick={() => navigate("/businesses")} title="Đổi cửa hàng">
          {business.name} · {ROLE_LABELS[business.myRole]} ▾
        </button>
        <span className="spacer" />
        <span className="muted">{me?.fullName}</span>
        <button className="ghost" onClick={() => void logout().then(() => navigate("/login"))}>
          Đăng xuất
        </button>
      </header>
      <nav className="sidebar">
        <NavLink end to="/app">
          Bắt đầu
        </NavLink>
        <NavLink to="/app/business">Thông tin cửa hàng</NavLink>
        {(can("MEMBER_INVITE") || can("MEMBER_MANAGE")) && <NavLink to="/app/members">Thành viên</NavLink>}
        <NavLink to="/app/roles">{isOwner ? "Vai trò và quyền" : "Quyền của tôi"}</NavLink>
        {can("AUDIT_LOG_VIEW") && <NavLink to="/app/audit">Nhật ký thao tác</NavLink>}
        <div className="nav-section">Sắp có</div>
        <span className="nav-disabled">Kênh bán</span>
        <span className="nav-disabled">Sản phẩm</span>
        <span className="nav-disabled">Tồn kho</span>
        <span className="nav-disabled">Đơn hàng</span>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
