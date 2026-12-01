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
    try {
      await action();
      setMessage({ kind: "info", text: success });
      await load();
      await refreshBusiness();
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    }
  }

  async function invite(event: FormEvent) {
    event.preventDefault();
    const emails = inviteForm.emails
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    setMessage(null);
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
    }
  }

  function changeRole(member: Member, role: Role) {
    if (role === member.role) return;
    const ownerChange = role === "OWNER" || member.role === "OWNER";
    const text = ownerChange
      ? `Đổi vai trò ${member.fullName} thành ${ROLE_LABELS[role]}? Thay đổi liên quan OWNER cần xác nhận.`
      : `Đổi vai trò ${member.fullName} thành ${ROLE_LABELS[role]}?`;
    if (!confirm(text)) return;
    if (role === "OWNER" && !confirm("Xác nhận lần 2: người này sẽ có toàn quyền với cửa hàng.")) return;
    void run(
      () => api.put(`/api/current-business/members/${member.userId}/role`, { role }),
      "Đã đổi vai trò.",
    );
  }

  function deactivate(member: Member) {
    const self = member.userId === me?.userId;
    const reason = prompt(
      self
        ? "Bạn sẽ rời cửa hàng và không truy cập được nữa. Lý do:"
        : `${member.fullName} sẽ không truy cập được cửa hàng. Lý do vô hiệu:`,
    );
    if (!reason) return;
    void run(
      () => api.post(`/api/current-business/members/${member.userId}/deactivate`, { reason }),
      self ? "Bạn đã rời cửa hàng." : "Đã vô hiệu thành viên.",
    );
  }

  return (
    <div>
      <h1>Thành viên</h1>
      {message && <div className={`alert ${message.kind}`}>{message.text}</div>}
      <div className="tabs">
        <button className={tab === "members" ? "active" : ""} onClick={() => setTab("members")}>
          Thành viên ({members.filter((m) => m.status === "ACTIVE").length})
        </button>
        <button className={tab === "invitations" ? "active" : ""} onClick={() => setTab("invitations")}>
          Lời mời ({invitations.filter((i) => i.status === "PENDING").length} đang chờ)
        </button>
      </div>

      {tab === "members" && (
        <section className="card">
          <table>
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Tham gia</th>
                <th>Người mời</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const touchesOwner = m.role === "OWNER";
                const manageable = canManage && (isOwner || !touchesOwner);
                return (
                  <tr key={m.userId} className={m.status === "INACTIVE" ? "inactive" : ""}>
                    <td>{m.fullName}</td>
                    <td>{m.email}</td>
                    <td>
                      {manageable && m.status === "ACTIVE" ? (
                        <select value={m.role} onChange={(e) => changeRole(m, e.target.value as Role)}>
                          {assignableRoles.concat(assignableRoles.includes(m.role) ? [] : [m.role]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        ROLE_LABELS[m.role]
                      )}
                    </td>
                    <td>
                      {m.status === "ACTIVE" ? "Đang hoạt động" : "Đã vô hiệu"}
                      {m.deactivatedReason && <div className="muted small">{m.deactivatedReason}</div>}
                    </td>
                    <td>{formatTime(m.joinedAt)}</td>
                    <td>{m.invitedByName ?? "—"}</td>
                    <td className="actions">
                      {m.status === "ACTIVE" && (manageable || m.userId === me?.userId) && (
                        <button className="ghost danger" onClick={() => deactivate(m)}>
                          {m.userId === me?.userId ? "Rời cửa hàng" : "Vô hiệu"}
                        </button>
                      )}
                      {m.status === "INACTIVE" && manageable && (
                        <button
                          className="ghost"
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
        </section>
      )}

      {tab === "invitations" && (
        <>
          {canInvite && (
            <form className="card" onSubmit={invite}>
              <h2>Mời thành viên</h2>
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
              <button className="primary">Gửi lời mời</button>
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
          )}
          <section className="card">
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
        </>
      )}
    </div>
  );
}
