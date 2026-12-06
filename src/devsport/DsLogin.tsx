import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage, useSession } from "../session";
import { DS } from "./kit";
import logo from "./logo.jpg";
import "./devsport.css";

/** 01 · Đăng nhập: same Gomika account; after login the shop is chosen as in Gomika. */
export function DsLogin() {
  const { me, business, refresh } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Đăng nhập · DevSport Admin";
  }, []);

  if (me && business) return <Navigate to={DS} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/login", { email, password });
      resetCsrf();
      await refresh();
      navigate(`/businesses?auto=1&next=${encodeURIComponent(DS)}`, { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ds ds-login">
      <div className="ds-login-art">
        <img src={logo} alt="DevSport · Bật chất thể thao" />
      </div>
      <div className="ds-login-panel">
        <form className="ds-login-box" onSubmit={submit}>
          <h1>Đăng nhập</h1>
          <div className="sub">Vui lòng đăng nhập để tiếp tục</div>
          {error && <div className="ds-alert error">{error}</div>}
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Nhập email" autoComplete="username" required autoFocus />
          </label>
          <label>
            Mật khẩu
            <span style={{ position: "relative", display: "block" }}>
              <input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
                required
                style={{ paddingRight: 64 }}
              />
              <button
                type="button"
                className="link"
                onClick={() => setShow((s) => !s)}
                style={{ position: "absolute", right: 6, top: 4, minHeight: 34 }}
                aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {show ? "Ẩn" : "Hiện"}
              </button>
            </span>
          </label>
          <div className="row-between">
            <span />
            <Link to="/forgot-password">Quên mật khẩu?</Link>
          </div>
          <button className="primary" disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
          <footer>© {new Date().getFullYear()} DevSport · quản lý trên Gomika</footer>
        </form>
      </div>
    </div>
  );
}
