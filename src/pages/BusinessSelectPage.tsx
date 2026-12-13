import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ROLE_LABELS, formatTime, type BusinessSummary, type MyInvitation } from "../api";
import { errorMessage, useSession } from "../session";
import { initials, Modal } from "../ui";
import refreshIcon from "../assets/figma/business-refresh.svg";
import addIcon from "../assets/figma/business-add-white.svg";
import invitationIcon from "../assets/figma/business-invitation.svg";
import newShopIcon from "../assets/figma/business-add-green.svg";
import enterIcon from "../assets/figma/business-enter.svg";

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

  async function load(allowAutoOpen = false) {
    try {
      const [list, mine] = await Promise.all([
        api.get<BusinessSummary[]>("/api/businesses"),
        api.get<MyInvitation[]>("/api/invitations/mine"),
      ]);
      setBusinesses(list);
      setInvitations(mine);
      // A first-time user with no shop gets the create form, unless an invitation is waiting:
      // then the invitation is the next step and the form would cover it.
      if (list.length === 0 && mine.length === 0) setShowCreate(true);
      const auto = allowAutoOpen && params.get("auto") === "1" && mine.length === 0 && list.length > 0;
      if (auto && (list.length === 1 || list[0].lastAccessedAt)) {
        await open(list[0].businessId, params.get("next") ?? "/app");
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  useEffect(() => {
    void load(true);
  }, []);

  async function open(businessId: string, next = "/app") {
    setError(null);
    try {
      await api.post(`/api/businesses/${businessId}/activate`);
      await refreshBusiness();
      navigate(next.startsWith("/app") || next.startsWith("/devsport") ? next : "/app");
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
    <div className="business-page">
      <header className="business-header row-between">
        <h1 className="logo"><span className="logo-mark">G</span> Gomika</h1>
        <div className="row">
          <span className="user-chip">{me?.fullName}<span className="avatar sm round">{initials(me?.fullName ?? "?")}</span></span>
          <button className="ghost" onClick={() => void logout().then(() => navigate("/login"))}>
            Đăng xuất
          </button>
        </div>
      </header>

      <main className="business-main">
        <div className="business-toolbar row-between">
          <div className="row">
            <button onClick={() => void load()}><img src={refreshIcon} alt="" /> Tải lại</button>
            <button className="primary" onClick={() => setShowCreate(true)}><img src={addIcon} alt="" /> Thêm cửa hàng</button>
          </div>
          <input className="business-search" aria-label="Tìm cửa hàng" placeholder="Tìm cửa hàng" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {error && <div className="alert error">{error}</div>}

        {invitations.map((invitation) => (
          <section key={invitation.invitationId} className="business-invitation">
            <span className="avatar"><img src={invitationIcon} alt="" /></span>
            <div>
              <strong>Lời mời tham gia {invitation.businessName}</strong>
              <div className="muted small">
                {invitation.invitedByName ?? "Quản trị viên"} mời bạn với vai trò {ROLE_LABELS[invitation.role]} · hết hạn {formatTime(invitation.expiresAt)}
              </div>
            </div>
            <div className="row">
              <button onClick={() => void respond(invitation, false)}>
                Từ chối
              </button>
              <button className="primary" onClick={() => void respond(invitation, true)}>
                Chấp nhận
              </button>
            </div>
          </section>
        ))}

        <section aria-label="Cửa hàng bạn tham gia">
          {businesses === null && <p className="muted">Đang tải…</p>}
          {businesses?.length === 0 && (
            <p className="muted">
              {invitations.length > 0
                ? "Bạn chưa thuộc cửa hàng nào. Chấp nhận lời mời ở trên để vào cửa hàng, hoặc tạo cửa hàng mới của riêng bạn."
                : "Bạn chưa thuộc cửa hàng nào. Tạo cửa hàng mới, hoặc nhờ chủ cửa hàng gửi lời mời tới email của bạn."}
            </p>
          )}
          {businesses && query && filtered.length === 0 && <p className="muted">Không tìm thấy cửa hàng.</p>}
          <div className="business-tiles">
            {filtered.map((b) => (
              <article key={b.businessId} className="business-tile">
                <span className={`business-role ${b.role === "OWNER" ? "owner" : ""}`}>{ROLE_LABELS[b.role]}</span>
                <span className={`avatar round ${b.role === "OWNER" ? "owner" : ""}`}>{initials(b.name)}</span>
                <h2>{b.name}</h2>
                <p className="muted small">{b.slug} · {b.timezone === "Asia/Ho_Chi_Minh" ? "GMT+7" : b.timezone} · {b.currency}</p>
                <button className="business-enter" onClick={() => void open(b.businessId, params.get("next") ?? "/app")}><img src={enterIcon} alt="" /> Truy cập</button>
              </article>
            ))}
            <button className="business-new" onClick={() => setShowCreate(true)}>
              <span><img src={newShopIcon} alt="" /></span>
              <strong>Tạo cửa hàng mới</strong>
              <small>Mỗi cửa hàng có sản phẩm, đơn hàng và nhân viên riêng</small>
            </button>
          </div>
        </section>
      </main>

      {showCreate && (
        <Modal title="Thêm cửa hàng mới" onClose={() => setShowCreate(false)} footer={
          <>
            <button onClick={() => setShowCreate(false)}>Hủy</button>
            <button className="primary" form="create-business" disabled={busy}>{busy ? "Đang tạo…" : "Thêm"}</button>
          </>
        }>
          <form id="create-business" onSubmit={create}>
            {error && <div className="alert error">{error}</div>}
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
          </form>
        </Modal>
      )}
    </div>
  );
}
