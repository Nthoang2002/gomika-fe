import { useCallback, useEffect, useState } from "react";
import { api, formatTime, type AuditLog } from "../api";
import { errorMessage } from "../session";
import { Badge, Empty, Modal, PageHead } from "../ui";

function formatValue(value: string | null) {
  if (!value) return "—";
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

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
  const [search, setSearch] = useState("");
  const searchTerm = search.trim().toLocaleLowerCase("vi");
  const visible = rows.filter((row) => !searchTerm || [row.action, row.actorName, row.targetType, row.targetId].some((value) => value?.toLocaleLowerCase("vi").includes(searchTerm)));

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
      <PageHead title="Nhật ký thao tác" />
      {error && <div className="alert error">{error}</div>}
      <section className="card flush striped-list audit-list">
        <div className="toolbar filters">
          <input className="search" aria-label="Tìm nhật ký" placeholder="Đối tượng, thao tác" value={search} onChange={(event) => setSearch(event.target.value)} />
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
              <option value="">Mọi loại thao tác</option>
              <option value="ACTIVITY">Thao tác</option>
              <option value="SECURITY">Bảo mật</option>
            </select>
          </label>
          <label>
            Hành động
            <input value={action} onChange={(e) => setAction(e.target.value.toUpperCase())} placeholder="VD: MEMBER_INVITED" />
          </label>
        </div>
        {visible.length === 0 ? (
          <Empty>Không có thao tác nào khớp bộ lọc.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>Thời điểm</th>
                <th>Người thực hiện</th>
                <th>Loại</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Kết quả</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => (
                <tr key={row.id} onClick={() => setSelected(row)} className="clickable">
                  <td className="stt">{index + 1}</td>
                  <td>{formatTime(row.createdAt)}</td>
                  <td>
                    {row.actorName ?? "—"}
                    {row.actorRole && <div className="muted small">{row.actorRole}</div>}
                  </td>
                  <td><Badge tone={row.category === "SECURITY" ? "amber" : "gray"}>{row.category === "SECURITY" ? "Bảo mật" : "Thao tác"}</Badge></td>
                  <td>{row.action}</td>
                  <td className="small">{row.targetType ? `${row.targetType} ${row.targetId ?? ""}` : "—"}</td>
                  <td>{row.outcome}</td>
                  <td className="actions"><button className="link" onClick={(event) => { event.stopPropagation(); setSelected(row); }}>Chi tiết</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="table-foot">{visible.length} bản ghi</div>
      </section>
      {selected && (
        <Modal title={selected.action} onClose={() => setSelected(null)} wide>
          <p className="muted small">
            {formatTime(selected.createdAt)} · {selected.actorEmail ?? "—"} · IP {selected.ipAddress ?? "—"}
          </p>
          <div className="two-col">
            <div>
              <h3>Trước</h3>
              <pre>{formatValue(selected.before)}</pre>
            </div>
            <div>
              <h3>Sau</h3>
              <pre>{formatValue(selected.after)}</pre>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
