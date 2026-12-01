import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage } from "../session";

export function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function requestOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/forgot-password", { email });
      setStep("reset");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function reset(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/reset-password", {
        email,
        otp,
        newPassword: password,
        confirmPassword: confirm,
      });
      resetCsrf();
      navigate("/login", { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      {step === "email" ? (
        <form className="card auth-card" onSubmit={requestOtp}>
          <h1 className="brand">Gomika</h1>
          <h2>Quên mật khẩu</h2>
          {error && <div className="alert error">{error}</div>}
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </label>
          <button className="primary" disabled={busy}>
            Gửi mã
          </button>
          <Link className="small" to="/login">
            Quay lại đăng nhập
          </Link>
        </form>
      ) : (
        <form className="card auth-card" onSubmit={reset}>
          <h1 className="brand">Gomika</h1>
          <h2>Đặt lại mật khẩu</h2>
          <div className="alert info">Nếu email có tài khoản, mã 6 số đã được gửi tới {email}.</div>
          {error && <div className="alert error">{error}</div>}
          <label>
            Mã OTP
            <input value={otp} onChange={(e) => setOtp(e.target.value)} pattern="[0-9]{6}" maxLength={6} required />
          </label>
          <label>
            Mật khẩu mới
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
          </label>
          <label>
            Xác nhận mật khẩu mới
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>
          <button className="primary" disabled={busy}>
            Đặt lại mật khẩu
          </button>
          <p className="muted small">Mọi phiên đăng nhập cũ sẽ bị đăng xuất.</p>
        </form>
      )}
    </div>
  );
}
