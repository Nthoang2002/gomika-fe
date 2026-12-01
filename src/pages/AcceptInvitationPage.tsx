import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ROLE_LABELS, type BusinessSummary } from "../api";
import { errorMessage, useSession } from "../session";

/** Landing page of the invitation email link. */
export function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { me, refreshBusiness, logout } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const business = await api.post<BusinessSummary>("/api/invitations/accept", { token });
      await refreshBusiness();
      alert(`Bạn đã tham gia ${business.name} với vai trò ${ROLE_LABELS[business.role]}.`);
      navigate("/app");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1 className="brand">Gomika</h1>
        <h2>Lời mời tham gia cửa hàng</h2>
        <p>
          Bạn đang đăng nhập bằng <strong>{me?.email}</strong>. Lời mời chỉ dùng được với đúng email được mời.
        </p>
        {error && <div className="alert error">{error}</div>}
        <button className="primary" onClick={() => void accept()} disabled={busy || !token}>
          Chấp nhận lời mời
        </button>
        <button
          className="link"
          onClick={() =>
            void logout().then(() =>
              navigate(`/login?next=${encodeURIComponent(`/invitations/accept?token=${token}`)}`),
            )
          }
        >
          Đăng nhập bằng email khác
        </button>
      </div>
    </div>
  );
}
