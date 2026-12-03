import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { WarehouseDetail } from "../types";
import { Alert, Badge, BASE, blank, ChannelBadge, Empty, Modal, num, PageHead, useAction, useLoad } from "../ui";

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
      () => api.put(`${BASE}/inventory/warehouses/${w.warehouseId}`, { name: w.name, code: w.code, allowOrders: w.allowOrders, address: w.address, phone: w.phone ?? "", status }),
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
                <th className="ta-center">Cho phép tạo đơn</th>
                <th className="num">Có thể bán</th>
                <th>Kết nối dùng kho</th>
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
                    <div className="sub mono">{w.code}</div>
                  </td>
                  <td>
                    <div>{w.address ?? <span className="muted">Chưa có địa chỉ</span>}</div>
                    {w.phone && <div className="muted small">{w.phone}</div>}
                  </td>
                  <td className="ta-center">{w.allowOrders ? <span className="green-text strong">✓</span> : <span className="muted">—</span>}</td>
                  <td className="num strong">
                    {num(w.available)}
                    {!w.openingLocked && (
                      <button className="link sub amber-text" onClick={() => navigate(`/app/warehouses/${w.warehouseId}/opening-stock`)}>
                        Khai báo tồn đầu kỳ
                      </button>
                    )}
                  </td>
                  <td>
                    {w.channels.length === 0 ? (
                      <span className="muted">—</span>
                    ) : (
                      <div className="chip-row">
                        {w.channels.map((c) => (
                          <ChannelBadge key={c} type={c} />
                        ))}
                      </div>
                    )}
                  </td>
                  <td>{w.status === "ACTIVE" ? <Badge tone="green">Hoạt động</Badge> : <Badge>Vô hiệu</Badge>}</td>
                  <td className="actions">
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
          {toggling.status === "ACTIVE" && (toggling.available > 0 || toggling.channels.length > 0) && (
            <div className="warn-box">
              {toggling.available > 0 && <div>Kho còn {num(toggling.available)} sản phẩm có thể bán.</div>}
              {toggling.channels.length > 0 && <div>Kênh đang lấy hàng từ kho này cần chọn kho khác.</div>}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/** Screen 18: "Thêm kho hàng" and editing a warehouse. */
function WarehouseForm({ warehouse, onClose, onSaved }: { warehouse: WarehouseDetail | null; onClose: () => void; onSaved: () => void }) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    name: warehouse?.name ?? "",
    code: warehouse?.code ?? "",
    address: warehouse?.address ?? "",
    phone: warehouse?.phone ?? "",
    allowOrders: warehouse?.allowOrders ?? true,
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      allowOrders: form.allowOrders,
      address: blank(form.address),
      phone: form.phone.trim(),
      status: warehouse?.status ?? "ACTIVE",
    };
    const ok = await run(() =>
      warehouse ? api.put(`${BASE}/inventory/warehouses/${warehouse.warehouseId}`, body) : api.post(`${BASE}/inventory/warehouses`, body),
    );
    if (ok) onSaved();
  }
  return (
    <Modal
      title={warehouse ? `Sửa ${warehouse.name}` : "Thêm kho hàng"}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="warehouse-form" disabled={busy}>
            Lưu kho
          </button>
        </>
      }
    >
      <form id="warehouse-form" onSubmit={submit}>
        <Alert message={message} />
        <div className="form-grid">
          <label>
            Tên kho *
            <input value={form.name} required maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ví dụ: Kho Đà Nẵng" />
          </label>
          <label>
            Mã tùy chỉnh
            <input
              value={form.code}
              maxLength={30}
              pattern="[A-Za-z0-9._\-]{1,30}"
              title="Chữ, số, dấu chấm, gạch ngang hoặc gạch dưới"
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="Để trống: tự sinh"
            />
          </label>
          <label className="full">
            Địa chỉ *
            <input value={form.address} required maxLength={500} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Số nhà, đường, phường, quận, tỉnh" />
            <span className="hint">Dùng làm địa chỉ lấy hàng khi gửi đơn sang đơn vị vận chuyển.</span>
          </label>
          <label>
            Số điện thoại kho *
            <input value={form.phone} required pattern="0\d{9}" title="10 số, bắt đầu bằng 0" onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09xx xxx xxx" />
          </label>
          <div className="switch-field">
            <span className="switch-label">Cho phép tạo đơn</span>
            <button
              type="button"
              role="switch"
              aria-checked={form.allowOrders}
              className={`switch ${form.allowOrders ? "on" : ""}`}
              onClick={() => setForm({ ...form, allowOrders: !form.allowOrders })}
            >
              <i />
            </button>
            <span className="hint">Đơn có thể lấy hàng từ kho này</span>
          </div>
        </div>
        {!warehouse && <p className="hint">Sau khi tạo, khai báo tồn đầu kỳ cho kho trước khi nhận đơn và nhập hàng.</p>}
      </form>
    </Modal>
  );
}
