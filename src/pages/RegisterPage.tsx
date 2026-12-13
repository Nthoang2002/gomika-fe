import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, resetCsrf } from "../api";
import { errorMessage, useSession } from "../session";
import { AuthLayout } from "./AuthLayout";
import { invitedEmail } from "./LoginPage";

export function RegisterPage() {
  const [params] = useSearchParams();
  const invited = invitedEmail(params);
  // Invited email that registered earlier but never verified: go straight to the OTP step.
  const verifyOnly = !!invited && params.get("verify") === "1";
  const [step, setStep] = useState<"form" | "otp">(verifyOnly ? "otp" : "form");
  const [form, setForm] = useState({
    fullName: "",
    email: invited ?? "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    accepted: false,
  });
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    verifyOnly ? `Email ${invited} đã đăng ký nhưng chưa xác thực. Bấm “Gửi mã xác thực” để nhận mã 6 số qua email.` : null,
  );
  const [busy, setBusy] = useState(false);
  const { refresh } = useSession();
  const navigate = useNavigate();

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
          {invited && (
            <div className="alert info">
              Tạo tài khoản bằng email được mời <strong>{invited}</strong>. Sau khi xác thực mã OTP, lời mời sẽ được chấp nhận tự
              động.
            </div>
          )}
          {error && <div className="alert error">{error}</div>}
          <label>
            Họ và tên *
            <input value={form.fullName} onChange={(e) => update("fullName", e.target.value)} minLength={2} maxLength={100} placeholder="Nguyễn Văn A" autoComplete="name" required />
          </label>
          <div className="auth-fields">
            <label className={invited ? "auth-invite-email" : undefined}>
              Email *
              <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} readOnly={!!invited} placeholder="ban@email.com" autoComplete="email" required />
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
            {verifyOnly ? "Gửi mã xác thực" : "Gửi lại mã"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
