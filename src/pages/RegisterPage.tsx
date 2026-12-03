import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage, useSession } from "../session";
import { AuthLayout } from "./AuthLayout";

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
    <AuthLayout search={params.toString()} variant="register">
      {step === "form" ? (
        <form className="auth-form" onSubmit={register}>
          {error && <div className="alert error">{error}</div>}
          <label>
            Họ và tên *
            <input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} minLength={2} maxLength={100} placeholder="Nguyễn Văn A" autoComplete="name" required />
          </label>
          <div className="auth-fields">
            <label>
              Email *
              <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="ban@email.com" autoComplete="email" required />
            </label>
            <label>
              Số điện thoại (tùy chọn)
              <input type="tel" value={form.phoneNumber} onChange={(e) => update("phoneNumber", e.target.value)} pattern="0[0-9]{9}" placeholder="09xx xxx xxx" autoComplete="tel" />
            </label>
            <label>
              Mật khẩu *
              <input type="password" value={form.password} onChange={(e) => update("password", e.target.value)} minLength={8} placeholder="Tối thiểu 8 ký tự" autoComplete="new-password" required />
            </label>
            <label>
              Nhập lại mật khẩu *
              <input type="password" value={form.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} autoComplete="new-password" required />
            </label>
          </div>
          <span className="hint">Tối thiểu 8 ký tự, có chữ hoa, chữ thường và chữ số.</span>
          <label className="checkbox">
            <input type="checkbox" checked={form.accepted} onChange={(e) => update("accepted", e.target.checked)} required />
            Tôi đồng ý Điều khoản sử dụng và Chính sách bảo mật
          </label>
          <button className="primary" disabled={busy}>
            {busy ? "Đang gửi…" : "Tạo tài khoản"}
          </button>
          <div className="auth-account">
            Đã có tài khoản? <Link to={{ pathname: "/login", search: params.toString() }}>Đăng nhập</Link>
          </div>
        </form>
      ) : (
        <form className="auth-form" onSubmit={verify}>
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
    </AuthLayout>
  );
}
