import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage, useSession } from "../session";
import { AuthLayout } from "./AuthLayout";

/** Email locked in by an invitation link (`/login?email=…&next=/invitations/…`), else null. */
export function invitedEmail(params: URLSearchParams) {
  return params.get("next")?.startsWith("/invitations") ? params.get("email") || null : null;
}

export function LoginPage() {
  const [params] = useSearchParams();
  const invited = invitedEmail(params);
  const [email, setEmail] = useState(invited ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useSession();
  const navigate = useNavigate();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/login", { email, password });
      resetCsrf();
      await refresh();
      const next = params.get("next");
      // UC-01.3 A1: enter the only / last used business directly when possible.
      navigate(next?.startsWith("/invitations") ? next : `/businesses?auto=1&next=${encodeURIComponent(next ?? "/app")}`, {
        replace: true,
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout search={params.toString()}>
      <form className="auth-form" onSubmit={submit}>
        {invited && (
          <div className="alert info">
            Đăng nhập bằng email được mời <strong>{invited}</strong> để nhận lời mời tham gia cửa hàng.
          </div>
        )}
        {error && <div className="alert error">{error}</div>}
        <label className={invited ? "auth-invite-email" : undefined}>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} readOnly={!!invited} autoComplete="username" required autoFocus={!invited} />
        </label>
        <label>
          Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nhập mật khẩu" autoComplete="current-password" required autoFocus={!!invited} />
        </label>
        <Link className="auth-forgot" to="/forgot-password">Quên mật khẩu?</Link>
        <div className="auth-divider">Đăng nhập bằng tài khoản khác</div>
        <div className="auth-social" title="Đăng nhập qua mạng xã hội chưa được cấu hình">
          <button type="button" className="auth-facebook" disabled><span>f</span> Tiếp tục với Facebook</button>
          <button type="button" className="auth-google" disabled><span>G</span> Tiếp tục với Google</button>
        </div>
        <button className="primary" disabled={busy}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
    </AuthLayout>
  );
}
