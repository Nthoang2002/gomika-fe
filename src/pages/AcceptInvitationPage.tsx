import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError, ROLE_LABELS, type BusinessSummary, type InvitationPreview } from "../api";
import { errorMessage, useSession } from "../session";

function formatLocal(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

const CLOSED_MESSAGES: Record<string, string> = {
  ACCEPTED: "Lời mời này đã được chấp nhận.",
  DECLINED: "Lời mời này đã bị từ chối.",
  REVOKED: "Lời mời này đã bị người mời thu hồi. Hãy liên hệ cửa hàng nếu bạn vẫn cần tham gia.",
};

/**
 * Landing page of the invitation email link. Open to everyone: it looks the invitation up by
 * token, then leads the visitor to register (new email) or sign in (existing account) with the
 * invited email, and accepts automatically once they come back signed in with that email.
 */
export function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const auto = params.get("auto") === "1";
  const { me, loading, refreshBusiness, logout } = useSession();
  const navigate = useNavigate();
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<BusinessSummary | null>(null);
  const autoTried = useRef(false);

  useEffect(() => {
    if (!token) {
      setLookupError("Liên kết mời thiếu mã. Hãy mở lại đúng liên kết trong email.");
      return;
    }
    let cancelled = false;
    api
      .post<InvitationPreview>("/api/invitations/lookup", { token })
      .then((preview) => !cancelled && setInvitation(preview))
      .catch((e) => {
        if (cancelled) return;
        setLookupError(
          e instanceof ApiError && e.status === 410
            ? "Liên kết mời không còn hiệu lực. Có thể lời mời đã được gửi lại bằng liên kết mới, hoặc cửa hàng đã ngừng hoạt động."
            : errorMessage(e),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const matches = !!me && !!invitation && me.email.toLowerCase() === invitation.email.toLowerCase();
  const pending = invitation?.status === "PENDING";

  const accept = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const business = await api.post<BusinessSummary>("/api/invitations/accept", { token });
      await refreshBusiness();
      setJoined(business);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [token, refreshBusiness]);

  // Back from login/register with the invited email: accept without another click.
  useEffect(() => {
    if (auto && pending && matches && !autoTried.current) {
      autoTried.current = true;
      void accept();
    }
  }, [auto, pending, matches, accept]);

  const back = `/invitations/accept?token=${encodeURIComponent(token)}&auto=1`;
  const authSearch = invitation
    ? `?email=${encodeURIComponent(invitation.email)}&next=${encodeURIComponent(back)}`
    : "";

  async function switchAccount() {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
    }
  }

  /** Way out of a dead end (bad link, expired or closed invitation): never leave the visitor stuck. */
  function exits() {
    if (loading) return null;
    return me ? (
      <button className="primary" onClick={() => navigate("/businesses")}>
        Về trang của tôi
      </button>
    ) : (
      <>
        <button className="primary" onClick={() => navigate("/login")}>
          Đăng nhập
        </button>
        <button className="link" onClick={() => navigate("/")}>
          Về trang chủ Gomika
        </button>
      </>
    );
  }

  function body() {
    if (lookupError) {
      return (
        <>
          <div className="alert error">{lookupError}</div>
          {exits()}
        </>
      );
    }
    if (!invitation || loading) return <p className="muted">Đang tải lời mời…</p>;

    if (joined) {
      return (
        <>
          <div className="alert info" role="status">
            Bạn đã tham gia <strong>{joined.name}</strong> với vai trò {ROLE_LABELS[joined.role]}.
          </div>
          <button className="primary" onClick={() => navigate("/app")}>
            Vào cửa hàng
          </button>
        </>
      );
    }

    if (invitation.status === "EXPIRED") {
      return (
        <>
          <div className="alert warn">
            Lời mời đã hết hạn lúc {formatLocal(invitation.expiresAt)}. Hãy nhờ người mời gửi lại lời mời mới.
          </div>
          {exits()}
        </>
      );
    }

    if (!pending) {
      return (
        <>
          <div className="alert warn">{CLOSED_MESSAGES[invitation.status] ?? "Lời mời không còn hiệu lực."}</div>
          {invitation.status === "ACCEPTED" && matches ? (
            <button className="primary" onClick={() => navigate("/businesses")}>
              Vào cửa hàng của tôi
            </button>
          ) : (
            exits()
          )}
        </>
      );
    }

    if (me && !matches) {
      return (
        <>
          <div className="alert warn">
            Bạn đang đăng nhập bằng <strong>{me.email}</strong>, nhưng lời mời này gửi tới{" "}
            <strong>{invitation.email}</strong>. Hãy đăng xuất rồi tiếp tục bằng đúng email được mời.
          </div>
          <button className="primary" onClick={() => void switchAccount()} disabled={busy}>
            Đăng xuất và tiếp tục với {invitation.email}
          </button>
          <button className="link" onClick={() => navigate("/businesses")}>
            Giữ tài khoản hiện tại, về trang của tôi
          </button>
        </>
      );
    }

    if (me && matches) {
      return (
        <>
          {error && <div className="alert error">{error}</div>}
          <p>
            Bạn đang đăng nhập đúng email được mời <strong>{me.email}</strong>.
          </p>
          <button className="primary" onClick={() => void accept()} disabled={busy}>
            {busy ? "Đang chấp nhận…" : "Chấp nhận lời mời"}
          </button>
        </>
      );
    }

    if (invitation.account === "NONE") {
      return (
        <>
          <p>
            Email <strong>{invitation.email}</strong> chưa có tài khoản Gomika. Hãy tạo tài khoản bằng đúng email này, sau khi
            xác thực mã OTP lời mời sẽ được chấp nhận tự động.
          </p>
          <button className="primary" onClick={() => navigate(`/register${authSearch}`)}>
            Đăng ký với {invitation.email}
          </button>
        </>
      );
    }

    if (invitation.account === "UNVERIFIED") {
      return (
        <>
          <p>
            Email <strong>{invitation.email}</strong> đã đăng ký nhưng chưa xác thực. Hãy xác thực email bằng mã OTP, lời mời sẽ
            được chấp nhận ngay sau đó.
          </p>
          <button className="primary" onClick={() => navigate(`/register${authSearch}&verify=1`)}>
            Xác thực email {invitation.email}
          </button>
        </>
      );
    }

    return (
      <>
        <p>
          Email <strong>{invitation.email}</strong> đã có tài khoản Gomika. Hãy đăng nhập bằng email này, lời mời sẽ được chấp
          nhận tự động.
        </p>
        <button className="primary" onClick={() => navigate(`/login${authSearch}`)}>
          Đăng nhập với {invitation.email}
        </button>
        <button className="link" onClick={() => navigate("/forgot-password")}>
          Quên mật khẩu?
        </button>
      </>
    );
  }

  return (
    <div className="auth-page">
      <div className="card auth-card invite-card">
        <h1 className="brand">Gomika</h1>
        <h2>Lời mời tham gia cửa hàng</h2>
        {invitation && !lookupError && (
          <div className="link-facts invite-facts">
            <div>
              <span>Cửa hàng</span>
              <strong>{invitation.businessName}</strong>
            </div>
            <div>
              <span>Vai trò</span>
              <strong>{ROLE_LABELS[invitation.role]}</strong>
            </div>
            <div>
              <span>Email được mời</span>
              <strong>{invitation.email}</strong>
            </div>
            {invitation.status === "PENDING" && (
              <div>
                <span>Hết hạn</span>
                <strong>{formatLocal(invitation.expiresAt)}</strong>
              </div>
            )}
            {invitation.invitedByName && (
              <div>
                <span>Người mời</span>
                <strong>{invitation.invitedByName}</strong>
              </div>
            )}
          </div>
        )}
        {body()}
      </div>
    </div>
  );
}
