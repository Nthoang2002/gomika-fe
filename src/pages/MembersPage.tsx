import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  api,
  formatTime,
  ROLE_LABELS,
  type Invitation,
  type InviteResult,
  type Member,
  type Role,
} from "../api";
import { errorMessage, useSession } from "../session";
import { Badge, Empty, Modal, PageHead, Segmented } from "../ui";

const INVITE_OUTCOME: Record<InviteResult["outcome"], string> = {
  INVITED: "Đã mời",
  ALREADY_MEMBER: "Đã là thành viên",
  ALREADY_PENDING: "Đã có lời mời đang chờ",
};

const INVITATION_STATUS: Record<string, string> = {
  PENDING: "Đang chờ",
  ACCEPTED: "Đã chấp nhận",
  DECLINED: "Đã từ chối",
  REVOKED: "Đã thu hồi",
  EXPIRED: "Hết hạn",
};

/** UC-01.4 and UC-01.5 */
export function MembersPage() {
  const { business, me, can, refreshBusiness } = useSession();
  const isOwner = business?.myRole === "OWNER";
  const canManage = can("MEMBER_MANAGE");
  const canInvite = can("MEMBER_INVITE");
  const [tab, setTab] = useState<"members" | "invitations">("members");
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [message, setMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [inviteForm, setInviteForm] = useState({ emails: "", role: "OPERATOR" as Role, note: "" });
  const [inviteResults, setInviteResults] = useState<InviteResult[]>([]);
  const [showInvite, setShowInvite] = useState(false);
  const [memberQuery, setMemberQuery] = useState("");
  const [memberStatus, setMemberStatus] = useState("");
  const [roleEdit, setRoleEdit] = useState<{ member: Member; role: Role } | null>(null);
  const [deactivation, setDeactivation] = useState<{ member: Member; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const invitableRoles: Role[] = isOwner
    ? ["MANAGER", "OPERATOR", "ACCOUNTANT", "CUSTOMER_SERVICE"]
    : ["OPERATOR", "ACCOUNTANT", "CUSTOMER_SERVICE"];
  const assignableRoles: Role[] = isOwner
    ? ["OWNER", "MANAGER", "OPERATOR", "ACCOUNTANT", "CUSTOMER_SERVICE"]
    : ["OPERATOR", "ACCOUNTANT", "CUSTOMER_SERVICE"];

  const load = useCallback(async () => {
    try {
      setMembers(await api.get<Member[]>("/api/current-business/members"));
      setInvitations(await api.get<Invitation[]>("/api/current-business/invitations"));
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    setBusy(true);
    try {
      await action();
      setMessage({ kind: "info", text: success });
      await load();
      await refreshBusiness();
      return true;
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    const emails = inviteForm.emails
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    setMessage(null);
    setBusy(true);
    try {
      const response = await api.post<{ results: InviteResult[] }>("/api/current-business/invitations", {
        emails,
        role: inviteForm.role,
        note: inviteForm.note || null,
      });
      setInviteResults(response.results);
      setInviteForm((f) => ({ ...f, emails: "", note: "" }));
      await load();
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(member: Member, role: Role) {
    if (role === member.role) return;
    if (role === "OWNER" && !confirm("Xác nhận lần 2: người này sẽ có toàn quyền với cửa hàng.")) return;
    const saved = await run(
      () => api.put(`/api/current-business/members/${member.userId}/role`, { role }),
      "Đã đổi vai trò.",
    );
    if (saved) setRoleEdit(null);
  }

  async function deactivate(member: Member, reason: string) {
    const self = member.userId === me?.userId;
    const saved = await run(
      () => api.post(`/api/current-business/members/${member.userId}/deactivate`, { reason }),
      self ? "Bạn đã rời cửa hàng." : "Đã vô hiệu thành viên.",
    );
    if (saved) setDeactivation(null);
  }

  const search = memberQuery.trim().toLocaleLowerCase("vi");
  const visibleMembers = members.filter((member) =>
    (!memberStatus || member.status === memberStatus) &&
    (!search || member.fullName.toLocaleLowerCase("vi").includes(search) || member.email.toLowerCase().includes(search))
  );
  const pendingInvitations = invitations.filter((invitation) => invitation.status === "PENDING").length;
  const activeOwners = members.filter((member) => member.status === "ACTIVE" && member.role === "OWNER").length;

  return (
    <div>
      <PageHead title="Thành viên">
        {canInvite && <button className="primary" onClick={() => { setMessage(null); setInviteResults([]); setShowInvite(true); }}>+ Mời thành viên</button>}
      </PageHead>
      {message && !showInvite && !roleEdit && !deactivation && <div className={`alert ${message.kind}`}>{message.text}</div>}
      <Segmented items={[
        { key: "members", label: "Thành viên", count: members.length },
        { key: "invitations", label: "Lời mời đang chờ", count: pendingInvitations },
      ]} value={tab} onChange={(key) => setTab(key === "members" ? "members" : "invitations")} />

      {tab === "members" && (
        <section className="card flush member-list striped-list">
          <div className="toolbar">
            <input className="search" aria-label="Tìm thành viên" placeholder="Tên, email" value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} />
            <select aria-label="Trạng thái thành viên" value={memberStatus} onChange={(event) => setMemberStatus(event.target.value)}>
              <option value="">Mọi trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Vô hiệu</option>
            </select>
          </div>
          {visibleMembers.length ? (
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Thành viên</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Tham gia</th>
                  <th>Người mời</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visibleMembers.map((m, index) => {
                  const touchesOwner = m.role === "OWNER";
                  const manageable = canManage && (isOwner || !touchesOwner);
                  return (
                    <tr key={m.userId} className={m.status === "INACTIVE" ? "inactive" : ""}>
                      <td className="stt">{index + 1}</td>
                      <td>
                        <strong>{m.fullName}</strong>
                        <div className="muted small">{m.email}</div>
                      </td>
                      <td><Badge tone={touchesOwner ? "blue" : "gray"}>{touchesOwner ? "OWNER" : ROLE_LABELS[m.role]}</Badge></td>
                      <td>
                        <Badge tone={m.status === "ACTIVE" ? "green" : "gray"}>{m.status === "ACTIVE" ? "Hoạt động" : "Vô hiệu"}</Badge>
                        {m.deactivatedReason && <div className="muted small">{m.deactivatedReason}</div>}
                      </td>
                      <td>{formatTime(m.joinedAt)}</td>
                      <td>{m.invitedByName ?? "—"}</td>
                      <td className="actions">
                        {manageable && m.status === "ACTIVE" && <button className="link" onClick={() => { setMessage(null); setRoleEdit({ member: m, role: m.role }); }}>Đổi vai trò</button>}
                        {m.status === "ACTIVE" && (manageable || m.userId === me?.userId) && (
                          <button className="link danger" onClick={() => { setMessage(null); setDeactivation({ member: m, reason: "" }); }}>
                            {m.userId === me?.userId ? "Rời cửa hàng" : "Vô hiệu"}
                          </button>
                        )}
                        {m.status === "INACTIVE" && manageable && (
                          <button
                            className="link"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () => api.post(`/api/current-business/members/${m.userId}/restore`),
                                "Đã khôi phục thành viên.",
                              )
                            }
                          >
                            Khôi phục
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : <Empty>Không tìm thấy thành viên.</Empty>}
          <div className="table-foot">{visibleMembers.length} thành viên · {activeOwners} OWNER đang hoạt động</div>
        </section>
      )}

      {showInvite && (
        <Modal title="Mời thành viên" onClose={() => setShowInvite(false)} footer={<>
          <button onClick={() => setShowInvite(false)}>{inviteResults.length ? "Đóng" : "Hủy"}</button>
          <button className="primary" disabled={busy} form="invite-member">Gửi lời mời</button>
        </>}>
          <form id="invite-member" onSubmit={invite}>
            {message && <div className={`alert ${message.kind}`}>{message.text}</div>}
            <label>
              Email (tối đa 10, cách nhau bởi dấu phẩy hoặc xuống dòng)
              <textarea
                value={inviteForm.emails}
                onChange={(e) => setInviteForm((f) => ({ ...f, emails: e.target.value }))}
                rows={2}
                required
              />
            </label>
            <div className="row">
              <label>
                Vai trò
                <select
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value as Role }))}
                >
                  {invitableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grow">
                Ghi chú
                <input
                  value={inviteForm.note}
                  maxLength={200}
                  onChange={(e) => setInviteForm((f) => ({ ...f, note: e.target.value }))}
                />
              </label>
            </div>
            {inviteResults.length > 0 && (
              <ul className="results">
                {inviteResults.map((r) => (
                  <li key={r.email}>
                    {r.email}: {INVITE_OUTCOME[r.outcome]}
                    {r.deliveryStatus === "FAILED" && <span className="badge warn">Gửi email lỗi</span>}
                    {r.acceptUrl && (
                      <button type="button" className="link" onClick={() => void navigator.clipboard.writeText(r.acceptUrl!)}>
                        Sao chép liên kết
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </form>
        </Modal>
      )}
      {roleEdit && (
        <Modal title={`Đổi vai trò · ${roleEdit.member.fullName}`} onClose={() => setRoleEdit(null)} footer={<>
          <button onClick={() => setRoleEdit(null)}>Hủy</button>
          <button className="primary" disabled={busy || roleEdit.role === roleEdit.member.role} onClick={() => void changeRole(roleEdit.member, roleEdit.role)}>Lưu vai trò</button>
        </>}>
          {message?.kind === "error" && <div className="alert error">{message.text}</div>}
          <div className="alert warn">Quyền mới có hiệu lực ngay, kể cả với phiên đang đăng nhập.</div>
          <label>Vai trò mới
            <select value={roleEdit.role} onChange={(event) => setRoleEdit({ ...roleEdit, role: event.target.value as Role })}>
              {assignableRoles.concat(assignableRoles.includes(roleEdit.member.role) ? [] : [roleEdit.member.role]).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
          </label>
        </Modal>
      )}
      {deactivation && (
        <Modal title={deactivation.member.userId === me?.userId ? "Rời cửa hàng?" : `Vô hiệu ${deactivation.member.fullName}?`} onClose={() => setDeactivation(null)} footer={<>
          <button onClick={() => setDeactivation(null)}>Hủy</button>
          <button className="danger-solid" disabled={busy} form="deactivate-member">{deactivation.member.userId === me?.userId ? "Rời cửa hàng" : "Vô hiệu"}</button>
        </>}>
          {message?.kind === "error" && <div className="alert error">{message.text}</div>}
          <p className="muted">Việc vô hiệu sẽ chấm dứt quyền truy cập cửa hàng ngay lập tức. Lịch sử thao tác vẫn được giữ.</p>
          <form id="deactivate-member" onSubmit={(event) => { event.preventDefault(); if (deactivation.reason.trim()) void deactivate(deactivation.member, deactivation.reason.trim()); }}>
            <label>Lý do <input value={deactivation.reason} required onChange={(event) => setDeactivation({ ...deactivation, reason: event.target.value })} /></label>
          </form>
        </Modal>
      )}
      {tab === "invitations" && (
        <section className="card flush striped-list">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Hạn</th>
                <th>Người mời</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invitations.map((i) => (
                <tr key={i.invitationId}>
                  <td>{i.email}</td>
                  <td>{ROLE_LABELS[i.role]}</td>
                  <td>
                    {INVITATION_STATUS[i.status] ?? i.status}
                    {i.status === "PENDING" && i.deliveryStatus === "FAILED" && (
                      <span className="badge warn">Gửi email lỗi</span>
                    )}
                  </td>
                  <td>{formatTime(i.expiresAt)}</td>
                  <td>{i.invitedByName ?? "—"}</td>
                  <td className="actions">
                    {canInvite && (i.status === "PENDING" || i.status === "EXPIRED") && (
                      <button
                        className="ghost"
                        onClick={() =>
                          void run(async () => {
                            const r = await api.post<{ acceptUrl: string }>(
                              `/api/current-business/invitations/${i.invitationId}/resend`,
                            );
                            await navigator.clipboard?.writeText(r.acceptUrl).catch(() => undefined);
                          }, "Đã gửi lại lời mời (liên kết mới đã được sao chép).")
                        }
                      >
                        Gửi lại
                      </button>
                    )}
                    {canInvite && i.status === "PENDING" && (
                      <button
                        className="ghost danger"
                        onClick={() =>
                          confirm(`Thu hồi lời mời gửi ${i.email}?`) &&
                          void run(
                            () => api.post(`/api/current-business/invitations/${i.invitationId}/revoke`),
                            "Đã thu hồi lời mời.",
                          )
                        }
                      >
                        Thu hồi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
