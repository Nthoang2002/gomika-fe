import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { WarehouseDetail } from "../types";
import { Alert, Badge, BASE, blank, dateTime, Empty, Modal, PageHead, useAction, useLoad } from "../ui";

/** Screens 15–19 · Kho hàng: list, add, edit and deactivate warehouses. */
export function WarehousesPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const canEdit = can("STOCK_ADJUST");
  const list = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const [editing, setEditing] = useState<WarehouseDetail | "new" | null>(null);
  const [toggling, setToggling] = useState<WarehouseDetail | null>(null);
  const { message, busy, run } = useAction();

  async function toggle(w: WarehouseDetail) {
    const status = w.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const ok = await run(
      () => api.put(`${BASE}/inventory/warehouses/${w.warehouseId}`, { name: w.name, address: w.address, phone: w.phone ?? "", status }),
      status === "ACTIVE" ? `Đã kích hoạt ${w.name}.` : `Đã vô hiệu ${w.name}.`,
    );
    setToggling(null);
    if (ok) await list.reload();
  }

  return (
    <div>
      <PageHead title="Kho hàng" sub="Kho thật nơi shop cất và xuất hàng; mỗi kho khai báo tồn đầu kỳ riêng.">
        {canEdit && (
          <button className="primary" onClick={() => setEditing("new")}>
            + Thêm kho
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush warehouse-list">
        {list.data?.length === 0 ? (
          <Empty>Chưa có kho.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Kho</th>
                <th>Địa chỉ · SĐT</th>
                <th>Tồn đầu kỳ</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((w, index) => (
                <tr key={w.warehouseId} className={w.status === "INACTIVE" ? "inactive" : ""}>
                  <td className="muted">{index + 1}</td>
                  <td>
                    <div className="strong">{w.name}</div>
                    {w.isDefault && <Badge tone="blue">Mặc định</Badge>}
                  </td>
                  <td>
                    <div>{w.address ?? <span className="muted">Chưa có địa chỉ</span>}</div>
                    {w.phone && <div className="muted small">{w.phone}</div>}
                  </td>
                  <td>
                    {w.openingLocked ? (
                      <>
                        <Badge tone="green">Đã chốt</Badge>
                        <div className="hint">Mốc kiểm đếm {dateTime(w.openingCountedAt)}</div>
                      </>
                    ) : (
                      <Badge tone="amber">Chưa chốt</Badge>
                    )}
                  </td>
                  <td>{w.status === "ACTIVE" ? <Badge tone="green">Hoạt động</Badge> : <Badge>Vô hiệu</Badge>}</td>
                  <td className="actions">
                    <button className="link" onClick={() => navigate(`/app/warehouses/${w.warehouseId}/opening-stock`)}>
                      Tồn đầu kỳ
                    </button>
                    {canEdit && (
                      <>
                        <button className="link" onClick={() => setEditing(w)}>
                          Sửa
                        </button>
                        {!w.isDefault && (
                          <button className={`link ${w.status === "ACTIVE" ? "danger" : ""}`} onClick={() => setToggling(w)}>
                            {w.status === "ACTIVE" ? "Vô hiệu" : "Kích hoạt"}
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {list.data && <div className="table-foot">{list.data.length} kho</div>}
      </section>
      {editing && (
        <WarehouseForm
          warehouse={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await list.reload();
          }}
        />
      )}
      {toggling && (
        <Modal
          title={toggling.status === "ACTIVE" ? `Vô hiệu ${toggling.name}?` : `Kích hoạt ${toggling.name}?`}
          onClose={() => setToggling(null)}
          footer={
            <>
              <button onClick={() => setToggling(null)}>Hủy</button>
              <button className={toggling.status === "ACTIVE" ? "danger-solid" : "primary"} disabled={busy} onClick={() => void toggle(toggling)}>
                {toggling.status === "ACTIVE" ? "Vô hiệu" : "Kích hoạt"}
              </button>
            </>
          }
        >
          <p className="muted">
            {toggling.status === "ACTIVE"
              ? "Kho không nhận đơn mới, không chọn được khi tạo phiếu. Tồn kho, lịch sử và phiếu cũ được giữ."
              : "Kho nhận đơn và phiếu nhập trở lại."}
          </p>
        </Modal>
      )}
    </div>
  );
}

function WarehouseForm({ warehouse, onClose, onSaved }: { warehouse: WarehouseDetail | null; onClose: () => void; onSaved: () => void }) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({ name: warehouse?.name ?? "", address: warehouse?.address ?? "", phone: warehouse?.phone ?? "" });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = { name: form.name.trim(), address: blank(form.address), phone: form.phone.trim(), status: warehouse?.status ?? "ACTIVE" };
    const ok = await run(() =>
      warehouse ? api.put(`${BASE}/inventory/warehouses/${warehouse.warehouseId}`, body) : api.post(`${BASE}/inventory/warehouses`, body),
    );
    if (ok) onSaved();
  }
  return (
    <Modal
      title={warehouse ? `Sửa ${warehouse.name}` : "Thêm kho"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="warehouse-form" disabled={busy}>
            Lưu
          </button>
        </>
      }
    >
      <form id="warehouse-form" onSubmit={submit}>
        <Alert message={message} />
        <label>
          Tên kho *
          <input value={form.name} required maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Kho TP.HCM" />
        </label>
        <label>
          Địa chỉ
          <input value={form.address} maxLength={500} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </label>
        <label>
          Số điện thoại
          <input value={form.phone} pattern="0\d{9}" title="10 số, bắt đầu bằng 0" onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        {!warehouse && <p className="hint">Sau khi tạo, khai báo tồn đầu kỳ cho kho trước khi nhận đơn và nhập hàng.</p>}
      </form>
    </Modal>
  );
}
