import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ROLE_LABELS, formatTime, type BusinessSummary, type MyInvitation } from "../api";
import { errorMessage, useSession } from "../session";

function suggestCode(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

/** UC-01.3 choose business, UC-01.2 create business, pending invitations. */
export function BusinessSelectPage() {
  const { me, refreshBusiness, logout } = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [businesses, setBusinesses] = useState<BusinessSummary[] | null>(null);
  const [invitations, setInvitations] = useState<MyInvitation[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", slug: "", slugTouched: false, warehouseAddress: "" });
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [list, mine] = await Promise.all([
        api.get<BusinessSummary[]>("/api/businesses"),
        api.get<MyInvitation[]>("/api/invitations/mine"),
      ]);
      setBusinesses(list);
      setInvitations(mine);
      if (list.length === 0) setShowCreate(true);
      const auto = params.get("auto") === "1" && mine.length === 0 && list.length > 0;
      if (auto && (list.length === 1 || list[0].lastAccessedAt)) {
        await open(list[0].businessId, params.get("next") ?? "/app");
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function open(businessId: string, next = "/app") {
    setError(null);
    try {
      await api.post(`/api/businesses/${businessId}/activate`);
      await refreshBusiness();
      navigate(next.startsWith("/app") ? next : "/app");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post("/api/businesses", {
        name: form.name,
        slug: form.slug,
        timezone: "Asia/Ho_Chi_Minh",
        warehouseAddress: form.warehouseAddress || null,
      });
      await refreshBusiness();
      navigate("/app");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function respond(invitation: MyInvitation, accept: boolean) {
    setError(null);
    try {
      if (accept) {
        await api.post(`/api/invitations/${invitation.invitationId}/accept`);
        await refreshBusiness();
        navigate("/app");
      } else {
        await api.post(`/api/invitations/${invitation.invitationId}/decline`);
        await load();
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const filtered = (businesses ?? []).filter(
    (b) =>
      !query ||
      b.name.toLowerCase().includes(query.toLowerCase()) ||
      b.slug.includes(query.toLowerCase()),
  );

  return (
    <div className="page-narrow">
      <header className="row-between">
        <h1 className="brand">Gomika</h1>
        <div className="row">
          <span className="muted">{me?.fullName}</span>
          <button className="ghost" onClick={() => void logout().then(() => navigate("/login"))}>
            Đăng xuất
          </button>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}

      {invitations.length > 0 && (
        <section className="card">
          <h2>Lời mời đang chờ</h2>
          {invitations.map((invitation) => (
            <div key={invitation.invitationId} className="list-row">
              <div>
                <strong>{invitation.businessName}</strong> ({invitation.businessSlug}) –{" "}
                {ROLE_LABELS[invitation.role]}
                <div className="muted small">
                  Mời bởi {invitation.invitedByName ?? "—"} · hết hạn {formatTime(invitation.expiresAt)}
                </div>
              </div>
              <div className="row">
                <button className="primary" onClick={() => void respond(invitation, true)}>
                  Chấp nhận
                </button>
                <button className="ghost" onClick={() => void respond(invitation, false)}>
                  Từ chối
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <div className="row-between">
          <h2>Cửa hàng bạn tham gia</h2>
          <button onClick={() => setShowCreate((v) => !v)}>{showCreate ? "Đóng" : "Tạo cửa hàng"}</button>
        </div>
        {businesses && businesses.length > 3 && (
          <input placeholder="Tìm theo tên hoặc mã" value={query} onChange={(e) => setQuery(e.target.value)} />
        )}
        {businesses === null && <p className="muted">Đang tải…</p>}
        {businesses?.length === 0 && (
          <p className="muted">
            Bạn chưa thuộc cửa hàng nào. Tạo cửa hàng mới, hoặc nhờ chủ cửa hàng gửi lời mời tới email của bạn.
          </p>
        )}
        <div className="grid">
          {filtered.map((b, index) => (
            <button key={b.businessId} className="business-card" onClick={() => void open(b.businessId)}>
              <span className="avatar">{b.name.slice(0, 2).toUpperCase()}</span>
              <span>
                <strong>{b.name}</strong>
                <span className="muted small block">
                  {b.slug} · {ROLE_LABELS[b.role]}
                </span>
                {index === 0 && b.lastAccessedAt && <span className="badge">Gần nhất</span>}
              </span>
            </button>
          ))}
        </div>
      </section>

      {showCreate && (
        <form className="card" onSubmit={create}>
          <h2>Tạo cửa hàng</h2>
          <label>
            Tên cửa hàng
            <input
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  slug: f.slugTouched ? f.slug : suggestCode(e.target.value),
                }))
              }
              minLength={2}
              maxLength={100}
              required
            />
          </label>
          <label>
            Mã cửa hàng
            <input
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value, slugTouched: true }))}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              minLength={3}
              maxLength={30}
              required
            />
            <span className="hint">3–30 ký tự: chữ thường không dấu, số, dấu gạch ngang. Không đổi được sau khi tạo.</span>
          </label>
          <label>
            Địa chỉ kho (tùy chọn)
            <input value={form.warehouseAddress} onChange={(e) => setForm((f) => ({ ...f, warehouseAddress: e.target.value }))} />
          </label>
          <p className="muted small">Múi giờ Asia/Ho_Chi_Minh, tiền tệ VND. Hệ thống tạo sẵn Kho mặc định và kênh "Bán trực tiếp".</p>
          <button className="primary" disabled={busy}>
            {busy ? "Đang tạo…" : "Tạo"}
          </button>
        </form>
      )}
    </div>
  );
}
