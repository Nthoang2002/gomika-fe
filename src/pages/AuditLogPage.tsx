import { useCallback, useEffect, useState } from "react";
import { api, formatTime, type AuditLog } from "../api";
import { errorMessage } from "../session";

function toIsoStart(date: string) {
  return new Date(`${date}T00:00:00`).toISOString();
}

function toIsoEnd(date: string) {
  const end = new Date(`${date}T00:00:00`);
  end.setDate(end.getDate() + 1);
  return end.toISOString();
}

function today(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

/** UC-01.8 */
export function AuditLogPage() {
  const [from, setFrom] = useState(today(-6));
  const [to, setTo] = useState(today());
  const [action, setAction] = useState("");
  const [category, setCategory] = useState("");
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const params = new URLSearchParams({ from: toIsoStart(from), to: toIsoEnd(to) });
    if (action) params.set("action", action);
    if (category) params.set("category", category);
    try {
      setRows(await api.get<AuditLog[]>(`/api/current-business/audit-logs?${params}`));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [from, to, action, category]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1>Nhật ký thao tác</h1>
      <section className="card row filters">
        <label>
          Từ ngày
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          Loại
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="ACTIVITY">Thao tác</option>
            <option value="SECURITY">Bảo mật</option>
          </select>
        </label>
        <label>
          Hành động
          <input value={action} onChange={(e) => setAction(e.target.value.toUpperCase())} placeholder="VD: MEMBER_INVITED" />
        </label>
      </section>
      {error && <div className="alert error">{error}</div>}
      <section className="card">
        {rows.length === 0 ? (
          <p className="muted">Không có thao tác nào trong khoảng đã chọn.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Người thực hiện</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} onClick={() => setSelected(row)} className="clickable">
                  <td>{formatTime(row.createdAt)}</td>
                  <td>
                    {row.actorName ?? "—"}
                    {row.actorRole && <div className="muted small">{row.actorRole}</div>}
                  </td>
                  <td>
                    {row.action}
                    {row.category === "SECURITY" && <span className="badge warn">Bảo mật</span>}
                  </td>
                  <td className="small">{row.targetType ? `${row.targetType} ${row.targetId ?? ""}` : "—"}</td>
                  <td>{row.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {selected && (
        <section className="card">
          <div className="row-between">
            <h2>{selected.action}</h2>
            <button className="ghost" onClick={() => setSelected(null)}>
              Đóng
            </button>
          </div>
          <p className="muted small">
            {formatTime(selected.createdAt)} · {selected.actorEmail ?? "—"} · IP {selected.ipAddress ?? "—"}
          </p>
          <div className="two-col">
            <div>
              <h3>Trước</h3>
              <pre>{selected.before ? JSON.stringify(JSON.parse(selected.before), null, 2) : "—"}</pre>
            </div>
            <div>
              <h3>Sau</h3>
              <pre>{selected.after ? JSON.stringify(JSON.parse(selected.after), null, 2) : "—"}</pre>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
