import { useEffect, useState } from "react";
import { api, GROUP_LABELS, PERMISSION_LABELS, ROLE_LABELS, type RolePermissions, type Role } from "../api";
import { errorMessage, useSession } from "../session";

const CONFIGURABLE: Role[] = ["MANAGER", "OPERATOR", "ACCOUNTANT", "CUSTOMER_SERVICE"];

/** UC-01.6: OWNER toggles permissions; other roles see their own role read-only. */
export function RolesPage() {
  const { business, refreshBusiness } = useSession();
  const isOwner = business?.myRole === "OWNER";
  const [role, setRole] = useState<Role>(isOwner ? "MANAGER" : business!.myRole);
  const [data, setData] = useState<RolePermissions | null>(null);
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const result = await api.get<RolePermissions>(`/api/current-business/roles/${role}/permissions`);
        setData(result);
        setDraft(Object.fromEntries(result.permissions.map((p) => [p.code, p.enabled])));
      } catch (e) {
        setMessage({ kind: "error", text: errorMessage(e) });
      }
    })();
  }, [role]);

  if (!data) return <div className="muted">Đang tải…</div>;
  const editable = isOwner && !data.readOnly;
  const changed = data.permissions.filter((p) => draft[p.code] !== p.enabled);
  const groups = Array.from(new Set(data.permissions.map((p) => p.group)));

  async function save() {
    const removed = changed.filter((p) => p.enabled && !draft[p.code]);
    if (
      removed.length > 0 &&
      !confirm(
        `${data!.activeMemberCount} thành viên ${ROLE_LABELS[role]} sẽ mất quyền: ${removed
          .map((p) => PERMISSION_LABELS[p.code] ?? p.code)
          .join(", ")}. Tiếp tục?`,
      )
    ) {
      return;
    }
    try {
      const result = await api.put<RolePermissions>(
        `/api/current-business/roles/${role}/permissions`,
        Object.fromEntries(changed.map((p) => [p.code, draft[p.code]])),
      );
      setData(result);
      setMessage({ kind: "info", text: "Đã lưu quyền. Áp dụng ngay ở thao tác kế tiếp của thành viên." });
      await refreshBusiness();
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    }
  }

  async function reset() {
    if (!confirm(`Khôi phục quyền mặc định cho ${ROLE_LABELS[role]}?`)) return;
    try {
      const result = await api.post<RolePermissions>(`/api/current-business/roles/${role}/permissions/reset`);
      setData(result);
      setDraft(Object.fromEntries(result.permissions.map((p) => [p.code, p.enabled])));
      setMessage({ kind: "info", text: "Đã khôi phục mặc định." });
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    }
  }

  return (
    <div>
      <h1>{isOwner ? "Vai trò và quyền" : "Quyền của tôi"}</h1>
      {message && <div className={`alert ${message.kind}`}>{message.text}</div>}
      {isOwner && (
        <div className="tabs">
          {CONFIGURABLE.map((r) => (
            <button key={r} className={r === role ? "active" : ""} onClick={() => setRole(r)}>
              {ROLE_LABELS[r]}
            </button>
          ))}
        </div>
      )}
      <section className="card">
        <p className="muted">
          {ROLE_LABELS[role]} · {data.activeMemberCount} thành viên đang giữ vai trò.{" "}
          {role === "CUSTOMER_SERVICE" && "Quyền mặc định của CSKH là đề xuất BA (Q22 chưa chốt)."}
        </p>
        {groups.map((group) => (
          <div key={group} className="perm-group">
            <h3>{GROUP_LABELS[group] ?? group}</h3>
            {data.permissions
              .filter((p) => p.group === group)
              .map((p) => (
                <label key={p.code} className="toggle">
                  <input
                    type="checkbox"
                    checked={draft[p.code] ?? false}
                    disabled={!editable}
                    onChange={(e) => setDraft((d) => ({ ...d, [p.code]: e.target.checked }))}
                  />
                  <span>{PERMISSION_LABELS[p.code] ?? p.code}</span>
                  {p.enabled !== p.defaultEnabled && <span className="badge">Đã tùy chỉnh</span>}
                </label>
              ))}
          </div>
        ))}
        {editable && (
          <div className="row">
            <button className="primary" disabled={changed.length === 0} onClick={() => void save()}>
              Lưu ({changed.length} thay đổi)
            </button>
            <button className="ghost" onClick={() => void reset()}>
              Khôi phục mặc định
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
