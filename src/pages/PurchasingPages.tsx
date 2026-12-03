import { useState, type FormEvent } from "react";
import { api } from "../api";
import { useSession } from "../session";
import type { Supplier } from "../types";
import { Alert, Badge, BASE, blank, Empty, Modal, PageHead, query, useAction, useLoad } from "../ui";

/** Screen 38 · Nhà cung cấp. */
export function SuppliersPage() {
  const { can } = useSession();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Supplier | "new" | null>(null);
  const list = useLoad(() => api.get<Supplier[]>(`${BASE}/suppliers${query({ q: search })}`), [search]);
  return (
    <div>
      <PageHead title="Nhà cung cấp" sub="Nơi shop nhập hàng; dùng khi tạo phiếu nhập.">
        {can("STOCK_ADJUST") && (
          <button className="primary" onClick={() => setEditing("new")}>
            + Thêm nhà cung cấp
          </button>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush striped-list">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
        >
          <input className="search" placeholder="Tìm tên, số điện thoại" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.length === 0 ? (
          <Empty>Chưa có nhà cung cấp.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Nhà cung cấp</th>
                <th>Liên hệ</th>
                <th>Địa chỉ</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((s, index) => (
                <tr key={s.supplierId} className={s.status === "INACTIVE" ? "inactive" : ""}>
                  <td className="muted">{index + 1}</td>
                  <td>
                    <div className="strong">{s.name}</div>
                    {s.note && <div className="hint">{s.note}</div>}
                  </td>
                  <td>
                    <div>{s.phone ?? "—"}</div>
                    {s.email && <div className="muted small">{s.email}</div>}
                  </td>
                  <td>{s.address ?? "—"}</td>
                  <td>{s.status === "ACTIVE" ? <Badge tone="green">Đang giao dịch</Badge> : <Badge>Ngừng</Badge>}</td>
                  <td className="actions">
                    {can("STOCK_ADJUST") && (
                      <button className="link" onClick={() => setEditing(s)}>
                        Sửa
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {editing && (
        <SupplierForm
          supplier={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await list.reload();
          }}
        />
      )}
    </div>
  );
}

function SupplierForm({ supplier, onClose, onSaved }: { supplier: Supplier | null; onClose: () => void; onSaved: () => void }) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    name: supplier?.name ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    note: supplier?.note ?? "",
    status: supplier?.status ?? "ACTIVE",
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      phone: blank(form.phone),
      email: blank(form.email),
      address: blank(form.address),
      note: blank(form.note),
      status: form.status,
    };
    const ok = await run(() => (supplier ? api.put(`${BASE}/suppliers/${supplier.supplierId}`, body) : api.post(`${BASE}/suppliers`, body)));
    if (ok) onSaved();
  }
  return (
    <Modal
      title={supplier ? `Sửa ${supplier.name}` : "Thêm nhà cung cấp"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="supplier-form" disabled={busy}>
            Lưu
          </button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={submit}>
        <Alert message={message} />
        <label>
          Tên nhà cung cấp *
          <input required maxLength={150} value={form.name} onChange={set("name")} />
        </label>
        <div className="form-grid">
          <label>
            Số điện thoại
            <input maxLength={20} value={form.phone} onChange={set("phone")} />
          </label>
          <label>
            Email
            <input type="email" maxLength={254} value={form.email} onChange={set("email")} />
          </label>
        </div>
        <label>
          Địa chỉ
          <input maxLength={500} value={form.address} onChange={set("address")} />
        </label>
        <label>
          Ghi chú
          <textarea rows={2} maxLength={500} value={form.note} onChange={set("note")} />
        </label>
        {supplier && (
          <label>
            Trạng thái
            <select value={form.status} onChange={set("status")}>
              <option value="ACTIVE">Đang giao dịch</option>
              <option value="INACTIVE">Ngừng giao dịch</option>
            </select>
          </label>
        )}
      </form>
    </Modal>
  );
}

