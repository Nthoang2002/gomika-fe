import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ROLE_LABELS, type Member } from "../api";
import type { WarehouseDetail } from "../types";
import { Badge, BASE, comingSoon, Empty, Modal, PageHead, PreviewBanner, Segmented, useLoad } from "../ui";

/**
 * Screens 11–13 · Bộ phận. Departments have no backend yet: every shop has one default
 * department holding all members and active warehouses, which is how access works today.
 */
const DEFAULT_NAME = "Tất cả nhân viên";

function useDepartmentData() {
  const members = useLoad(() => api.get<Member[]>(`${BASE}/members`), []);
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  return { members, warehouses };
}

export function DepartmentsPage() {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const { members, warehouses } = useDepartmentData();
  const activeMembers = (members.data ?? []).filter((m) => m.status === "ACTIVE");
  const activeWarehouses = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE");

  return (
    <div>
      <PageHead title="Bộ phận" sub="Nhóm nhân viên theo việc họ làm và kho họ được thao tác.">
        <button className="primary" onClick={() => setAdding(true)}>
          + Thêm bộ phận
        </button>
      </PageHead>
      <PreviewBanner>Hiện mọi nhân viên thuộc một bộ phận mặc định. Tạo bộ phận riêng và giới hạn theo kho đang phát triển.</PreviewBanner>
      <section className="card flush striped-list">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th>Bộ phận</th>
              <th className="num">Nhân viên</th>
              <th>Kho thuộc bộ phận</th>
              <th className="num">Giới hạn đang bật</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr className="clickable" onClick={() => navigate("/app/departments/default")}>
              <td className="muted">1</td>
              <td>
                <div className="strong">{DEFAULT_NAME}</div>
                <Badge tone="blue">Mặc định</Badge>
              </td>
              <td className="num">{activeMembers.length}</td>
              <td>{activeWarehouses.map((w) => w.name).join(", ") || "—"}</td>
              <td className="num">0</td>
              <td className="actions">
                <button className="link" onClick={() => navigate("/app/departments/default")}>
                  Cấu hình →
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="table-foot">1 bộ phận</div>
      </section>
      {adding && <AddDepartmentModal onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Screen 12 · Thêm bộ phận. */
function AddDepartmentModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    comingSoon("Tạo bộ phận");
    onClose();
  }
  return (
    <Modal
      title="Thêm bộ phận"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="department-form">
            Tạo bộ phận
          </button>
        </>
      }
    >
      <form id="department-form" onSubmit={submit}>
        <p className="muted">Bộ phận mới nhận sẵn quyền của vai trò Vận hành và tất cả kho đang hoạt động. Chỉnh chi tiết sau khi tạo.</p>
        <label>
          Tên bộ phận *
          <input value={name} required maxLength={100} placeholder="Ví dụ: Chăm sóc khách hàng" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="switch-field">
          <span className="switch-label">Bộ phận mặc định</span>
          <button type="button" role="switch" aria-checked={isDefault} className={`switch ${isDefault ? "on" : ""}`} onClick={() => setIsDefault(!isDefault)}>
            <i />
          </button>
          <span className="hint">Nhân viên mới chưa chọn bộ phận sẽ vào bộ phận này. Chỉ có một bộ phận mặc định.</span>
        </div>
      </form>
    </Modal>
  );
}

type Tab = "members" | "warehouses" | "roles" | "warehouse-perms" | "limits";

/** Screen 13 · Chi tiết bộ phận. */
export function DepartmentDetailPage() {
  const [tab, setTab] = useState<Tab>("members");
  const { members, warehouses } = useDepartmentData();
  const activeWarehouses = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE");
  const list = (members.data ?? []).filter((m) => m.status === "ACTIVE");

  return (
    <div>
      <PageHead title={DEFAULT_NAME} sub={<Link to="/app/departments">← Bộ phận</Link>}>
        <button disabled>Đang là mặc định</button>
        <button className="danger" onClick={() => comingSoon("Xóa bộ phận")}>
          Xóa bộ phận
        </button>
      </PageHead>
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "members", label: "Nhân viên", count: list.length },
          { key: "warehouses", label: "Kho thuộc bộ phận", count: activeWarehouses.length },
          { key: "roles", label: "Quyền theo vai trò" },
          { key: "warehouse-perms", label: "Quyền trên kho" },
          { key: "limits", label: "Giới hạn" },
        ]}
      />
      <section className="card flush striped-list" style={{ marginTop: 16 }}>
        {tab === "members" && (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }} />
                <th>Nhân viên</th>
                <th>Vai trò</th>
                <th>Bộ phận hiện tại</th>
                <th>Quyền</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.userId}>
                  <td className="green-text strong">{m.role === "OWNER" ? <span className="muted">—</span> : "✓"}</td>
                  <td>
                    <div className="strong">{m.fullName}</div>
                    <div className="sub">{m.email}</div>
                  </td>
                  <td>{ROLE_LABELS[m.role]}</td>
                  <td>{m.role === "OWNER" ? "—" : DEFAULT_NAME}</td>
                  <td>
                    {m.role === "OWNER" ? (
                      <span className="muted">Toàn quyền</span>
                    ) : (
                      <button className="link" onClick={() => comingSoon("Quyền riêng cho nhân viên")}>
                        Theo vai trò · đổi sang quyền riêng
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "warehouses" && (
          <table>
            <thead>
              <tr>
                <th>Kho</th>
                <th>Địa chỉ</th>
                <th>Cho phép tạo đơn</th>
              </tr>
            </thead>
            <tbody>
              {activeWarehouses.map((w) => (
                <tr key={w.warehouseId}>
                  <td>
                    <div className="strong">{w.name}</div>
                    <div className="sub mono">{w.code}</div>
                  </td>
                  <td>{w.address ?? "—"}</td>
                  <td>{w.allowOrders ? <span className="green-text strong">✓</span> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "roles" && (
          <Empty>
            Bộ phận đang dùng quyền theo vai trò của từng nhân viên. Xem và chỉnh tại <Link to="/app/roles">Vai trò &amp; quyền</Link>.
          </Empty>
        )}
        {(tab === "warehouse-perms" || tab === "limits") && (
          <Empty>
            {tab === "limits" ? "Giới hạn thao tác theo bộ phận" : "Quyền riêng trên từng kho"}: tính năng đang phát triển.
          </Empty>
        )}
      </section>
    </div>
  );
}
