import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage, useSession } from "../session";

export function RegisterPage() {
  const [step, setStep] = useState<"form" | "otp">("form");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    accepted: false,
  });
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  function update(field: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function register(event: FormEvent) {
    event.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/register", {
        fullName: form.fullName,
        email: form.email,
        phoneNumber: form.phoneNumber || null,
        password: form.password,
        confirmPassword: form.confirmPassword,
        acceptedTerms: form.accepted,
        acceptedPrivacyPolicy: form.accepted,
      });
      setStep("otp");
      setInfo(`Đã gửi mã 6 số tới ${form.email}. Mã có hiệu lực 5 phút.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/auth/verify-email", { email: form.email, otp });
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

  async function resend() {
    setError(null);
    try {
      await api.post("/api/auth/resend-verification", { email: form.email });
      setInfo("Nếu đủ điều kiện, mã mới đã được gửi (có thể gửi lại sau 60 giây).");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="auth-page">
      {step === "form" ? (
        <form className="card auth-card" onSubmit={register}>
          <h1 className="brand">Gomika</h1>
          <h2>Tạo tài khoản</h2>
          {error && <div className="alert error">{error}</div>}
          <label>
            Họ tên
            <input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} minLength={2} maxLength={100} required />
          </label>
          <label>
            Email
            <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
          </label>
          <label>
            Số điện thoại (tùy chọn)
            <input value={form.phoneNumber} onChange={(e) => update("phoneNumber", e.target.value)} pattern="0[0-9]{9}" placeholder="0912345678" />
          </label>
          <label>
            Mật khẩu
            <input type="password" value={form.password} onChange={(e) => update("password", e.target.value)} minLength={8} required />
            <span className="hint">Tối thiểu 8 ký tự, có chữ hoa, chữ thường và chữ số.</span>
          </label>
          <label>
            Xác nhận mật khẩu
            <input type="password" value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} required />
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={form.accepted} onChange={(e) => update("accepted", e.target.checked)} required />
            Tôi đồng ý Điều khoản sử dụng và Chính sách bảo mật
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Đang gửi…" : "Đăng ký"}
          </button>
          <div className="small">
            Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </div>
        </form>
      ) : (
        <form className="card auth-card" onSubmit={verify}>
          <h1 className="brand">Gomika</h1>
          <h2>Xác thực email</h2>
          {info && <div className="alert info">{info}</div>}
          {error && <div className="alert error">{error}</div>}
          <label>
            Mã OTP
            <input value={otp} onChange={(e) => setOtp(e.target.value)} pattern="[0-9]{6}" maxLength={6} inputMode="numeric" required autoFocus />
          </label>
          <button className="primary" disabled={busy}>
            Xác thực
          </button>
          <button type="button" className="link" onClick={resend}>
            Gửi lại mã
          </button>
        </form>
      )}
    </div>
  );
}
