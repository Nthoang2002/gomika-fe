import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type BusinessProfile, type Invitation, type InviteResult, type Member, type Role } from "../api";
import { useSession } from "../session";
import type { WarehouseDetail } from "../types";
import { BASE, comingSoon, date, initials, useAction, useLoad } from "../ui";
import type { WebsiteSettings } from "../pages/WebsitePage";
import { Drawer, Head, Icon, Loading, Msg, Pill, useWebsite } from "./kit";

const ROLE: Record<Role, { label: string; tone: string }> = {
  OWNER: { label: "Admin", tone: "blue" },
  MANAGER: { label: "Quản lý", tone: "indigo" },
  OPERATOR: { label: "Vận hành", tone: "purple" },
  ACCOUNTANT: { label: "Kế toán", tone: "amber" },
  CUSTOMER_SERVICE: { label: "CSKH", tone: "green" },
};

/** 19 · Người dùng: members and pending invitations of the shop (same accounts as Gomika). */
export function DsUsers() {
  const { can, me } = useSession();
  const members = useLoad(() => api.get<Member[]>(`${BASE}/members`), []);
  const invitations = useLoad(() => (can("MEMBER_INVITE") ? api.get<Invitation[]>(`${BASE}/invitations`) : Promise.resolve([] as Invitation[])), []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [inviting, setInviting] = useState(false);
  const { message, setMessage } = useAction();
  const text = q.trim().toLowerCase();
  const rows = (members.data ?? []).filter(
    (m) => (!status || m.status === status) && (!text || [m.email, m.fullName].some((v) => v.toLowerCase().includes(text))),
  );
  const pending = (invitations.data ?? []).filter((i) => i.status === "PENDING" && (!status || status === "PENDING") && (!text || i.email.toLowerCase().includes(text)));

  return (
    <div>
      <Head crumbs={[{ label: "Người dùng" }]} title="Người dùng" sub="Tài khoản nhân viên và phân quyền. Dùng chung tài khoản Gomika.">
        {can("MEMBER_INVITE") && (
          <button type="button" className="primary" onClick={() => setInviting(true)}>
            + Thêm người dùng
          </button>
        )}
      </Head>
      <Msg message={message} />
      <section className="ds-card flush">
        <div className="ds-toolbar">
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo email, họ tên…" aria-label="Tìm người dùng" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Trạng thái">
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="INACTIVE">Đã khóa</option>
            <option value="PENDING">Chờ nhận lời mời</option>
          </select>
        </div>
        {members.error && <div className="ds-alert error" style={{ margin: 16 }}>{members.error}</div>}
        {!members.data ? (
          <Loading />
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Tên đăng nhập</th>
                  <th>Họ tên</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                  <th className="num">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m, i) => (
                  <tr key={m.userId}>
                    <td className="stt">{i + 1}</td>
                    <td>
                      <div className="ds-prod" style={{ minWidth: 0 }}>
                        <span className="ds-avatar" style={{ width: 30, height: 30, fontSize: 11 }}>
                          {initials(m.fullName || m.email)}
                        </span>
                        <span className="strong">{m.email}</span>
                      </div>
                    </td>
                    <td>
                      {m.fullName}
                      {m.userId === me?.userId && <span className="muted small"> (bạn)</span>}
                    </td>
                    <td>
                      <Pill tone={ROLE[m.role].tone}>{ROLE[m.role].label}</Pill>
                    </td>
                    <td>{m.status === "ACTIVE" ? <Pill tone="green">Hoạt động</Pill> : <Pill tone="red">Đã khóa</Pill>}</td>
                    <td>{date(m.joinedAt)}</td>
                    <td className="num">
                      <Link to="/app/members" title="Đổi vai trò, khóa tài khoản trên Gomika" aria-label={`Quản lý ${m.email}`}>
                        <Icon name="edit" size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
                {pending.map((inv) => (
                  <tr key={inv.invitationId}>
                    <td className="stt">—</td>
                    <td className="strong">{inv.email}</td>
                    <td className="muted">Chưa nhận lời mời</td>
                    <td>
                      <Pill tone={ROLE[inv.role].tone}>{ROLE[inv.role].label}</Pill>
                    </td>
                    <td>
                      <Pill tone="amber">Chờ nhận lời mời</Pill>
                    </td>
                    <td>{date(inv.createdAt)}</td>
                    <td className="num">
                      <Link to="/app/members">Quản lý</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length + pending.length === 0 && <div className="ds-empty">Không có người dùng phù hợp.</div>}
          </div>
        )}
        <div className="ds-foot">
          <span>
            {rows.length} người dùng{pending.length ? ` · ${pending.length} lời mời đang chờ` : ""}
          </span>
        </div>
      </section>
      {inviting && (
        <InviteDrawer
          onClose={() => setInviting(false)}
          onDone={(text) => {
            setInviting(false);
            setMessage({ kind: "info", text });
            void invitations.reload();
          }}
        />
      )}
    </div>
  );
}

function InviteDrawer({ onClose, onDone }: { onClose: () => void; onDone: (text: string) => void }) {
  const { business } = useSession();
  const { message, busy, run } = useAction();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("OPERATOR");
  const [note, setNote] = useState("");
  const isOwner = business?.myRole === "OWNER";

  async function submit(e: FormEvent) {
    e.preventDefault();
    let results: InviteResult[] = [];
    const ok = await run(async () => {
      const response = await api.post<{ results: InviteResult[] }>(`${BASE}/invitations`, { emails: [email.trim()], role, note: note.trim() || null });
      results = response.results;
    });
    if (!ok) return;
    const r = results[0];
    onDone(
      r?.outcome === "ALREADY_MEMBER"
        ? `${email} đã là thành viên.`
        : r?.outcome === "ALREADY_PENDING"
          ? `${email} đã có lời mời đang chờ.`
          : r?.deliveryStatus === "FAILED"
            ? `Đã tạo lời mời cho ${email} nhưng gửi email lỗi; gửi lại ở Gomika > Nhân viên.`
            : `Đã gửi lời mời tới ${email}.`,
    );
  }

  return (
    <Drawer
      title="Thêm người dùng"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary" form="ds-invite" disabled={busy}>
            Gửi lời mời
          </button>
        </>
      }
    >
      <form id="ds-invite" className="ds-form" onSubmit={submit}>
        <Msg message={message} />
        <p className="muted small" style={{ margin: 0 }}>
          Người được mời nhận email, tạo hoặc dùng tài khoản Gomika sẵn có để vào cửa hàng.
        </p>
        <label>
          <span className="lab">Email <span className="req">*</span></span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label>
          Vai trò
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(ROLE) as Role[])
              .filter((r) => r !== "OWNER" || isOwner)
              .map((r) => (
                <option key={r} value={r}>
                  {ROLE[r].label}
                </option>
              ))}
          </select>
        </label>
        <label>
          Ghi chú
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </label>
      </form>
    </Drawer>
  );
}

/** 20 · Cài đặt hệ thống: shop information (Gomika business profile) and website payment settings. */
export function DsSettings() {
  const { business, can, refreshBusiness } = useSession();
  const site = useWebsite();
  const editable = can("BUSINESS_UPDATE");
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    name: business?.name ?? "",
    contactPhone: business?.contactPhone ?? "",
    contactEmail: business?.contactEmail ?? "",
    address: business?.address ?? "",
  });
  const [drawer, setDrawer] = useState<"bank" | "website" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  if (!business) return null;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api.put<BusinessProfile>("/api/current-business", { ...form, timezone: business!.timezone });
      await refreshBusiness();
    }, "Đã lưu thông tin cửa hàng.");
  }

  return (
    <div>
      <Head crumbs={[{ label: "Cài đặt hệ thống" }]} title="Cài đặt hệ thống" sub="Thông tin cửa hàng và cấu hình thanh toán" />
      {notice && <div className="ds-alert ok">{notice}</div>}
      <div className="ds-grid-2">
        <section className="ds-card">
          <h2>Thông tin cửa hàng</h2>
          <form className="ds-form" onSubmit={save}>
            <Msg message={message} />
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span className="ds-avatar" style={{ width: 52, height: 52, background: "var(--ds-navy)" }}>
                {initials(business.name)}
              </span>
              <button type="button" className="outline-blue" onClick={() => comingSoon("Đổi logo")}>
                Đổi logo
              </button>
            </div>
            <div className="two">
              <label>
                Tên cửa hàng
                <input value={form.name} onChange={set("name")} required maxLength={150} disabled={!editable} />
              </label>
              <label>
                Số điện thoại
                <input value={form.contactPhone} onChange={set("contactPhone")} inputMode="tel" disabled={!editable} />
              </label>
              <label>
                Email liên hệ
                <input type="email" value={form.contactEmail} onChange={set("contactEmail")} disabled={!editable} />
              </label>
              <label>
                Website
                <input value={site.data ? `${site.data.name} (mã ${site.data.code})` : "Chưa tạo"} readOnly />
              </label>
            </div>
            <label>
              Địa chỉ
              <input value={form.address} onChange={set("address")} disabled={!editable} />
            </label>
            {editable && (
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button className="primary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            )}
          </form>
        </section>
        <div>
          <section className="ds-card">
            <div className="ds-card-head">
              <h2>Chuyển khoản ngân hàng</h2>
              {site.data && (site.data.bankTransferEnabled ? <Pill tone="green">Đang bật</Pill> : <Pill>Đang tắt</Pill>)}
            </div>
            <p className="muted small" style={{ marginTop: 0 }}>
              Thông tin tài khoản hiện cho khách chọn chuyển khoản trên website. Shop tự xác nhận khi thấy tiền về.
            </p>
            {site.data?.bankTransferNote && <pre style={{ whiteSpace: "pre-wrap", font: "inherit", fontSize: 13, background: "#f7f9fc", padding: 10, borderRadius: 8 }}>{site.data.bankTransferNote}</pre>}
            {site.loading ? null : !site.data ? (
              <p className="small">Tạo website trước để cấu hình thanh toán.</p>
            ) : (
              editable && (
                <button type="button" className="outline-blue" onClick={() => setDrawer("bank")}>
                  Cấu hình
                </button>
              )
            )}
          </section>
          <section className="ds-card">
            <div className="ds-card-head">
              <h2>Website bán hàng</h2>
              {site.data && (site.data.acceptingOrders ? <Pill tone="green">Đang nhận đơn</Pill> : <Pill tone="amber">Chưa nhận đơn</Pill>)}
            </div>
            {site.data ? (
              <dl className="ds-dl">
                <dt>Kho</dt>
                <dd>{site.data.warehouseName ?? "—"}</dd>
                <dt>Phí giao</dt>
                <dd>{site.data.shippingFee.toLocaleString("vi-VN")} ₫{site.data.freeShippingFrom ? `, miễn phí từ ${site.data.freeShippingFrom.toLocaleString("vi-VN")} ₫` : ""}</dd>
                <dt>COD</dt>
                <dd>{site.data.codEnabled ? "Bật" : "Tắt"}</dd>
                <dt>Sản phẩm</dt>
                <dd>{site.data.publishedProductCount} đã đăng</dd>
              </dl>
            ) : (
              !site.loading && <p className="muted small">Cửa hàng chưa có website.</p>
            )}
            {editable && !site.loading && (
              <button type="button" className="outline-blue" style={{ marginTop: 12 }} onClick={() => setDrawer("website")}>
                {site.data ? "Sửa cài đặt website" : "Tạo website"}
              </button>
            )}
          </section>
        </div>
      </div>
      {drawer && (
        <WebsiteDrawer
          site={site.data}
          bankOnly={drawer === "bank"}
          onClose={() => setDrawer(null)}
          onSaved={(saved) => {
            site.setData(saved);
            setDrawer(null);
            setNotice("Đã lưu cài đặt website.");
          }}
        />
      )}
    </div>
  );
}

function WebsiteDrawer({
  site,
  bankOnly,
  onClose,
  onSaved,
}: {
  site: WebsiteSettings | null;
  bankOnly: boolean;
  onClose: () => void;
  onSaved: (s: WebsiteSettings) => void;
}) {
  const { business } = useSession();
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const { message, busy, run } = useAction();
  const [f, setF] = useState({
    code: site?.code ?? (business?.slug ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 50),
    name: site?.name ?? business?.name ?? "",
    enabled: site ? site.status === "ACTIVE" : false,
    warehouseId: site?.warehouseId ?? "",
    shippingFee: String(site?.shippingFee ?? 0),
    freeShippingFrom: site?.freeShippingFrom ? String(site.freeShippingFrom) : "",
    codEnabled: site?.codEnabled ?? true,
    bankTransferEnabled: site?.bankTransferEnabled ?? false,
    bankTransferNote: site?.bankTransferNote ?? "",
  });
  useEffect(() => {
    if (!f.warehouseId && warehouses.data?.length) {
      const preferred = warehouses.data.find((w) => w.isDefault) ?? warehouses.data[0];
      setF((x) => ({ ...x, warehouseId: preferred.warehouseId }));
    }
  }, [warehouses.data, f.warehouseId]);
  const digits = (v: string) => Number(v.replace(/[^0-9]/g, "") || 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    let saved: WebsiteSettings | null = null;
    const ok = await run(async () => {
      saved = await api.put<WebsiteSettings>(`${BASE}/website`, {
        code: f.code.trim().toLowerCase(),
        name: f.name.trim(),
        enabled: f.enabled,
        warehouseId: f.warehouseId || null,
        shippingFee: digits(f.shippingFee),
        freeShippingFrom: digits(f.freeShippingFrom),
        codEnabled: f.codEnabled,
        bankTransferEnabled: f.bankTransferEnabled,
        bankTransferNote: f.bankTransferNote.trim(),
      });
    });
    if (ok && saved) onSaved(saved);
  }

  return (
    <Drawer
      title={bankOnly ? "Chuyển khoản ngân hàng" : site ? "Cài đặt website" : "Tạo website"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary" form="ds-website" disabled={busy}>
            Lưu
          </button>
        </>
      }
    >
      <form id="ds-website" className="ds-form" onSubmit={submit}>
        <Msg message={message} />
        {!bankOnly && (
          <>
            <label>
              Mã website
              <input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} required pattern="[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?" />
              <span className="hint">Chữ thường, số, gạch ngang. Storefront cấu hình GOMIKA_WEBSITE_CODE bằng mã này.</span>
            </label>
            <label>
              Tên website
              <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={150} />
            </label>
            <label>
              Kho phục vụ website
              <select value={f.warehouseId} onChange={(e) => setF({ ...f, warehouseId: e.target.value })}>
                {(warehouses.data ?? []).map((w) => (
                  <option key={w.warehouseId} value={w.warehouseId} disabled={w.status !== "ACTIVE" || !w.allowOrders}>
                    {w.name}
                    {!w.openingLocked ? " (chưa chốt tồn)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <div className="two">
              <label>
                Phí giao hàng (₫)
                <input inputMode="numeric" value={f.shippingFee} onChange={(e) => setF({ ...f, shippingFee: e.target.value })} />
              </label>
              <label>
                Miễn phí giao từ (₫)
                <input inputMode="numeric" value={f.freeShippingFrom} placeholder="Không miễn phí" onChange={(e) => setF({ ...f, freeShippingFrom: e.target.value })} />
              </label>
            </div>
            <label className="checkbox" style={{ fontWeight: 400 }}>
              <input type="checkbox" checked={f.codEnabled} onChange={(e) => setF({ ...f, codEnabled: e.target.checked })} />
              Thanh toán khi nhận hàng (COD)
            </label>
          </>
        )}
        <label className="checkbox" style={{ fontWeight: 400 }}>
          <input type="checkbox" checked={f.bankTransferEnabled} onChange={(e) => setF({ ...f, bankTransferEnabled: e.target.checked })} />
          Cho khách chọn chuyển khoản
        </label>
        {f.bankTransferEnabled && (
          <label>
            Thông tin chuyển khoản
            <textarea rows={4} value={f.bankTransferNote} required maxLength={1000} placeholder="Ngân hàng, số tài khoản, chủ tài khoản" onChange={(e) => setF({ ...f, bankTransferNote: e.target.value })} />
          </label>
        )}
        {!bankOnly && (
          <label className="checkbox" style={{ fontWeight: 400 }}>
            <input type="checkbox" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} />
            Bật website (khách xem sản phẩm đã đăng và đặt hàng)
          </label>
        )}
        {warehouses.loading && <Loading />}
        <p className="muted small" style={{ margin: 0 }}>
          Cài đặt đầy đủ cũng có ở <Link to="/app/website">Gomika &gt; Website bán hàng</Link>.
        </p>
      </form>
    </Drawer>
  );
}


