import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Channel, ChannelType, Customer, Issue, IssueType, Page, WarehouseDetail } from "../types";
import { Alert, Badge, BASE, CHANNEL_LABELS, dateTime, Empty, ISSUE_TYPES, Modal, PageHead, Pager, query, Segmented, useAction, useLoad } from "../ui";

/** Customers remembered from manual orders (UC-04.9 step 4). */
export function CustomersPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const list = useLoad(() => api.get<Customer[]>(`${BASE}/customers${query({ q: search, limit: 100 })}`), [search]);
  return (
    <div>
      <PageHead title="Khách hàng" sub="Khách được lưu theo số điện thoại khi tạo đơn tay." />
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush striped-list">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
        >
          <input className="search" placeholder="Tìm số điện thoại hoặc tên" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.length === 0 ? (
          <Empty>Chưa có khách hàng.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Khách hàng</th>
                <th>Điện thoại</th>
                <th>Địa chỉ</th>
                <th className="num">Số đơn</th>
                <th>Đơn gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((c) => (
                <tr key={c.customerId} className="clickable" onClick={() => c.phone && !c.phone.includes("*") && navigate(`/app/orders?q=${encodeURIComponent(c.phone)}`)}>
                  <td className="strong">{c.name ?? <span className="muted">Chưa có tên</span>}</td>
                  <td className="mono">{c.phone}</td>
                  <td>{[c.addressLine, c.ward, c.district, c.province].filter(Boolean).join(", ") || <span className="muted">—</span>}</td>
                  <td className="num">{c.orderCount}</td>
                  <td>{dateTime(c.lastOrderAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

const DECLARABLE: ChannelType[] = ["FACEBOOK_PAGE", "ZALO"];

/** Screens 20–23 · Kênh bán: declared Facebook Page and Zalo channels; marketplaces wait for partner apps. */
export function ChannelsPage() {
  const { can } = useSession();
  const canConfigure = can("CHANNEL_CONFIGURE");
  const channels = useLoad(() => api.get<Channel[]>(`${BASE}/channel-accounts`), []);
  const warehouses = useLoad(() => (can("STOCK_VIEW") ? api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`) : Promise.resolve([] as WarehouseDetail[])), []);
  const [editing, setEditing] = useState<Channel | "new" | null>(null);
  const warehouseName = (id: string | null) => warehouses.data?.find((w) => w.warehouseId === id)?.name ?? "—";

  return (
    <div>
      <PageHead title="Kênh bán" sub="Kênh mà đơn hàng đến từ đó. Đơn từ Facebook, Zalo và bán trực tiếp được tạo tay.">
        {canConfigure && (
          <button className="primary" onClick={() => setEditing("new")}>
            + Khai báo kênh
          </button>
        )}
      </PageHead>
      {channels.error && <div className="alert error">{channels.error}</div>}
      <div className="stats">
        {(["SHOPEE", "TIKTOK_SHOP"] as ChannelType[]).map((type) => (
          <div className="stat" key={type}>
            <div className="row-between">
              <strong>{CHANNEL_LABELS[type]}</strong>
              <Badge tone="amber">Sắp có</Badge>
            </div>
            <div className="hint" style={{ marginTop: 6 }}>
              Kết nối tự động đồng bộ đơn và tồn kho; đang chờ ứng dụng đối tác được duyệt.
            </div>
          </div>
        ))}
      </div>
      <section className="card flush striped-list">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th>Kênh</th>
              <th>Loại</th>
              <th>Kho mặc định</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(channels.data ?? []).map((c, index) => (
              <tr key={c.channelAccountId} className={c.status !== "ACTIVE" ? "inactive" : ""}>
                <td className="muted">{index + 1}</td>
                <td className="strong">{c.name}</td>
                <td>
                  <Badge tone="blue">{CHANNEL_LABELS[c.channelType]}</Badge>
                </td>
                <td>{warehouseName(c.defaultWarehouseId)}</td>
                <td>{c.status === "ACTIVE" ? <Badge tone="green">Đang dùng</Badge> : <Badge>Ngừng</Badge>}</td>
                <td className="actions">
                  {canConfigure && c.channelType !== "SHOPEE" && c.channelType !== "TIKTOK_SHOP" && (
                    <button className="link" onClick={() => setEditing(c)}>
                      Sửa
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {editing && (
        <ChannelForm
          channel={editing === "new" ? null : editing}
          warehouses={(warehouses.data ?? []).filter((w) => w.status === "ACTIVE")}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await channels.reload();
          }}
        />
      )}
    </div>
  );
}

function ChannelForm({
  channel,
  warehouses,
  onClose,
  onSaved,
}: {
  channel: Channel | null;
  warehouses: WarehouseDetail[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    channelType: channel?.channelType ?? ("FACEBOOK_PAGE" as ChannelType),
    name: channel?.name ?? "",
    defaultWarehouseId: channel?.defaultWarehouseId ?? warehouses.find((w) => w.isDefault)?.warehouseId ?? "",
    status: channel?.status ?? "ACTIVE",
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = { ...form, name: form.name.trim(), defaultWarehouseId: form.defaultWarehouseId || null };
    const ok = await run(() => (channel ? api.put(`${BASE}/channel-accounts/${channel.channelAccountId}`, body) : api.post(`${BASE}/channel-accounts`, body)));
    if (ok) onSaved();
  }
  return (
    <Modal
      title={channel ? `Sửa kênh ${channel.name}` : "Khai báo kênh bán"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="channel-form" disabled={busy}>
            Lưu
          </button>
        </>
      }
    >
      <form id="channel-form" onSubmit={submit}>
        <Alert message={message} />
        <label>
          Loại kênh
          <select value={form.channelType} disabled={!!channel} onChange={(e) => setForm({ ...form, channelType: e.target.value as ChannelType })}>
            {(channel ? [channel.channelType] : DECLARABLE).map((type) => (
              <option key={type} value={type}>
                {CHANNEL_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tên kênh *
          <input required maxLength={150} value={form.name} placeholder="VD: Page DevSport Official" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>
          Kho mặc định
          <select value={form.defaultWarehouseId} onChange={(e) => setForm({ ...form, defaultWarehouseId: e.target.value })}>
            <option value="">Không chọn</option>
            {warehouses.map((w) => (
              <option key={w.warehouseId} value={w.warehouseId}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        {channel && channel.channelType !== "DIRECT" && (
          <label>
            Trạng thái
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ACTIVE">Đang dùng</option>
              <option value="DISCONNECTED">Ngừng dùng</option>
            </select>
          </label>
        )}
      </form>
    </Modal>
  );
}

const SEVERITY: Record<Issue["severity"], { label: string; tone: string }> = {
  HIGH: { label: "Cao", tone: "red" },
  MEDIUM: { label: "Trung bình", tone: "amber" },
  LOW: { label: "Thấp", tone: "gray" },
};

/** UC-04.8 Danh sách cần xử lý. */
export function IssuesPage() {
  const { can } = useSession();
  const [status, setStatus] = useState<Issue["status"]>("OPEN");
  const [type, setType] = useState<IssueType | "">("");
  const [page, setPage] = useState(0);
  const [closing, setClosing] = useState<{ issue: Issue; ignore: boolean } | null>(null);
  const counts = useLoad(() => api.get<Partial<Record<IssueType, number>>>(`${BASE}/issues/counts`), []);
  const list = useLoad(() => api.get<Page<Issue>>(`${BASE}/issues${query({ status, type, page, size: 50 })}`), [status, type, page]);
  const { message, busy, run } = useAction();

  async function close(note: string) {
    if (!closing) return;
    const path = closing.ignore ? "ignore" : "close";
    const ok = await run(() => api.post(`${BASE}/issues/${closing.issue.issueId}/${path}`, { note: note || null }), closing.ignore ? "Đã bỏ qua." : "Đã đóng việc.");
    setClosing(null);
    if (ok) await Promise.all([list.reload(), counts.reload()]);
  }

  return (
    <div>
      <PageHead title="Cần xử lý" />
      <Alert message={message} />
      {list.error && <div className="alert error">{list.error}</div>}
      <Segmented
        items={[
          { key: "OPEN" as const, label: "Đang mở", count: Object.values(counts.data ?? {}).reduce((s, n) => s + (n ?? 0), 0) },
          { key: "CLOSED" as const, label: "Đã xử lý" },
          { key: "IGNORED" as const, label: "Đã bỏ qua" },
        ]}
        value={status}
        onChange={(s) => (setStatus(s), setPage(0))}
      />
      <div className="stats">
        {(Object.keys(ISSUE_TYPES) as IssueType[]).map((t) => (
          <button key={t} className={`stat ${type === t ? "active" : ""}`} style={{ textAlign: "left", borderColor: type === t ? "var(--primary)" : undefined }} onClick={() => (setType(type === t ? "" : t), setPage(0))}>
            <div className="label">{ISSUE_TYPES[t]}</div>
            <div className="value">{counts.data?.[t] ?? 0}</div>
          </button>
        ))}
      </div>
      <section className="card flush striped-list">
        {list.data?.items.length === 0 ? (
          <Empty>{status === "OPEN" ? "Không có việc cần xử lý. 🎉" : "Không có mục nào."}</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>Lý do</th>
                <th>Mức độ</th>
                <th>Đối tượng</th>
                <th>Mô tả</th>
                <th>Lần gặp</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((i, index) => (
                <tr key={i.issueId}>
                  <td className="stt">{(list.data?.page ?? 0) * 50 + index + 1}</td>
                  <td className="strong">{ISSUE_TYPES[i.type]}</td>
                  <td>
                    <Badge tone={SEVERITY[i.severity].tone}>{SEVERITY[i.severity].label}</Badge>
                  </td>
                  <td>{i.targetType === "ORDER" ? <Link to={`/app/orders/${i.targetId}`}>{i.targetCode ?? "Đơn"}</Link> : i.targetCode ?? "—"}</td>
                  <td>
                    {i.description}
                    {i.resolutionNote && <div className="hint">Ghi chú: {i.resolutionNote}</div>}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <strong>{i.seenCount}</strong>
                    <div className="hint">{dateTime(i.lastSeenAt)}</div>
                    {i.closedAt && <div className="hint">đóng {dateTime(i.closedAt)}</div>}
                  </td>
                  <td className="actions">
                    {i.status === "OPEN" && can("ISSUE_PROCESS") && (
                      <>
                        <button className="link" onClick={() => setClosing({ issue: i, ignore: false })}>
                          Đã xử lý
                        </button>
                        <button className="link danger" onClick={() => setClosing({ issue: i, ignore: true })}>
                          Bỏ qua
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={list.data} onPage={setPage} />
      </section>
      {closing && <CloseIssueModal ignore={closing.ignore} busy={busy} onClose={() => setClosing(null)} onSubmit={(note) => void close(note)} />}
    </div>
  );
}

function CloseIssueModal({ ignore, busy, onClose, onSubmit }: { ignore: boolean; busy: boolean; onClose: () => void; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Modal
      title={ignore ? "Bỏ qua việc này?" : "Đánh dấu đã xử lý?"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className={ignore ? "danger-solid" : "primary"} disabled={busy || (ignore && !note.trim())} onClick={() => onSubmit(note.trim())}>
            {ignore ? "Bỏ qua" : "Đã xử lý"}
          </button>
        </>
      }
    >
      <label>
        {ignore ? "Lý do *" : "Ghi chú"}
        <textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}
