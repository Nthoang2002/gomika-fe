import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Page, Receipt, ReceiptStatus, Supplier, WarehouseDetail } from "../types";
import {
  Alert,
  Badge,
  BASE,
  blank,
  dateTime,
  Empty,
  Modal,
  money,
  num,
  PageHead,
  Pager,
  query,
  RECEIPT_STATUS,
  SkuPicker,
  toLocalInput,
  useAction,
  useLoad,
} from "../ui";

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
      <section className="card flush">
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

/** Phiếu nhập hàng list. */
export function ReceiptsPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [status, setStatus] = useState<ReceiptStatus | "">("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const list = useLoad(() => api.get<Page<Receipt>>(`${BASE}/purchase-receipts${query({ status, q: search, page, size: 30 })}`), [status, search, page]);
  return (
    <div>
      <PageHead title="Phiếu nhập hàng" sub="Hoàn tất phiếu thì cộng tồn kho và cập nhật giá vốn bình quân.">
        {can("STOCK_ADJUST") && (
          <button className="primary" onClick={() => navigate("/app/purchase-receipts/new")}>
            + Tạo phiếu nhập
          </button>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush">
        <div className="status-tabs">
          {(["", "DRAFT", "COMPLETED", "CANCELLED"] as const).map((s) => (
            <button key={s} className={status === s ? "active" : ""} onClick={() => (setStatus(s), setPage(0))}>
              {s === "" ? "Tất cả" : RECEIPT_STATUS[s].label}
            </button>
          ))}
        </div>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
            setPage(0);
          }}
        >
          <input className="search" placeholder="Tìm mã phiếu" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.items.length === 0 ? (
          <Empty>Chưa có phiếu nhập.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Nhà cung cấp</th>
                <th>Kho nhập</th>
                <th className="num">Số lượng</th>
                <th className="num">Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Ngày nhập</th>
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((r) => (
                <tr key={r.receiptId} className="clickable" onClick={() => navigate(`/app/purchase-receipts/${r.receiptId}`)}>
                  <td className="mono strong">{r.code}</td>
                  <td>{r.supplierName ?? <span className="muted">—</span>}</td>
                  <td>{r.warehouseName}</td>
                  <td className="num">{num(r.totalQuantity)}</td>
                  <td className="num">{money(r.totalAmount)}</td>
                  <td>
                    <Badge tone={RECEIPT_STATUS[r.status].tone}>{RECEIPT_STATUS[r.status].label}</Badge>
                  </td>
                  <td>{r.receivedAt ? dateTime(r.receivedAt) : <span className="muted">Tạo {dateTime(r.createdAt)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={list.data} onPage={setPage} />
      </section>
    </div>
  );
}

interface ReceiptLine {
  skuId: string;
  skuCode: string;
  name: string;
  quantity: string;
  unitCost: string;
  costAfter: number | null;
}

/** Create, edit (draft), complete or cancel one purchase receipt. */
export function ReceiptPage() {
  const { receiptId } = useParams();
  const isNew = !receiptId || receiptId === "new";
  const navigate = useNavigate();
  const { can } = useSession();
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const suppliers = useLoad(() => api.get<Supplier[]>(`${BASE}/suppliers${query({ status: "ACTIVE" })}`), []);
  const receipt = useLoad(() => (isNew ? Promise.resolve(null) : api.get<Receipt>(`${BASE}/purchase-receipts/${receiptId}`)), [receiptId]);
  const { message, busy, run } = useAction();
  const [header, setHeader] = useState({ supplierId: "", warehouseId: "", note: "" });
  const [lines, setLines] = useState<ReceiptLine[]>([]);
  const [completing, setCompleting] = useState(false);
  const [receivedAt, setReceivedAt] = useState(toLocalInput(new Date()));

  const r = receipt.data;
  const editable = can("STOCK_ADJUST") && (isNew || r?.status === "DRAFT");
  const costView = can("COST_VIEW");
  const usable = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE" && w.openingLocked);

  useEffect(() => {
    if (r) {
      setHeader({ supplierId: r.supplierId ?? "", warehouseId: r.warehouseId, note: r.note ?? "" });
      setLines(
        r.lines.map((l) => ({
          skuId: l.skuId,
          skuCode: l.skuCode,
          name: l.name,
          quantity: String(l.quantity),
          unitCost: l.unitCost === null ? "" : String(l.unitCost),
          costAfter: l.costAfter,
        })),
      );
    }
  }, [r]);

  useEffect(() => {
    if (isNew && !header.warehouseId && usable.length > 0) setHeader((h) => ({ ...h, warehouseId: (usable.find((w) => w.isDefault) ?? usable[0]).warehouseId }));
  }, [isNew, usable, header.warehouseId]);

  function update(index: number, patch: Partial<ReceiptLine>) {
    setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  const body = () => ({
    supplierId: header.supplierId || null,
    warehouseId: header.warehouseId,
    note: blank(header.note),
    lines: lines.map((l) => ({ skuId: l.skuId, quantity: Number(l.quantity || 0), unitCost: Number(l.unitCost || 0) })),
  });

  async function save() {
    let saved: Receipt | null = null;
    const ok = await run(async () => {
      saved = isNew ? await api.post<Receipt>(`${BASE}/purchase-receipts`, body()) : await api.put<Receipt>(`${BASE}/purchase-receipts/${receiptId}`, body());
    }, "Đã lưu phiếu nháp.");
    if (ok && saved) {
      const result: Receipt = saved;
      if (isNew) navigate(`/app/purchase-receipts/${result.receiptId}`, { replace: true });
      else receipt.setData(result);
    }
    return ok ? (saved as Receipt | null) : null;
  }

  async function complete() {
    const saved = await save();
    if (!saved) return;
    const ok = await run(
      async () => receipt.setData(await api.post<Receipt>(`${BASE}/purchase-receipts/${saved.receiptId}/complete`, { receivedAt: new Date(receivedAt).toISOString() })),
      "Đã nhập kho. Tồn kho và giá vốn đã cập nhật.",
    );
    setCompleting(false);
    if (ok && isNew) navigate(`/app/purchase-receipts/${saved.receiptId}`, { replace: true });
  }

  async function cancel() {
    if (!r || !window.confirm(`Hủy phiếu ${r.code}?`)) return;
    await run(async () => receipt.setData(await api.post<Receipt>(`${BASE}/purchase-receipts/${r.receiptId}/cancel`)), "Đã hủy phiếu.");
  }

  const totalQty = lines.reduce((s, l) => s + Number(l.quantity || 0), 0);
  const totalAmount = lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unitCost || 0), 0);
  if (receipt.error) return <div className="alert error">{receipt.error}</div>;
  if (!isNew && !r) return <div className="muted">Đang tải…</div>;

  return (
    <div>
      <Link className="back" to="/app/purchase-receipts">
        ← Phiếu nhập hàng
      </Link>
      <PageHead
        title={isNew ? "Tạo phiếu nhập" : `Phiếu nhập ${r!.code}`}
        sub={
          r && (
            <>
              <Badge tone={RECEIPT_STATUS[r.status].tone}>{RECEIPT_STATUS[r.status].label}</Badge> Tạo {dateTime(r.createdAt)}
              {r.receivedAt && ` · Nhập kho ${dateTime(r.receivedAt)}`}
              {r.cancelledAt && ` · Hủy ${dateTime(r.cancelledAt)}`}
            </>
          )
        }
      >
        {editable && (
          <>
            {r && (
              <button className="danger" onClick={() => void cancel()} disabled={busy}>
                Hủy phiếu
              </button>
            )}
            <button onClick={() => void save()} disabled={busy || lines.length === 0}>
              Lưu nháp
            </button>
            <button className="primary" onClick={() => setCompleting(true)} disabled={busy || lines.length === 0 || !header.warehouseId}>
              Hoàn tất nhập kho
            </button>
          </>
        )}
      </PageHead>
      <Alert message={message} />
      {isNew && usable.length === 0 && warehouses.data && <div className="alert warn">Chưa có kho nào chốt tồn đầu kỳ; chốt tồn đầu kỳ trước khi nhập hàng.</div>}
      <div className="split">
        <section className="card flush">
          {editable && (
            <div className="toolbar">
              <div className="grow">
                <SkuPicker
                  kind="STANDARD"
                  exclude={lines.map((l) => l.skuId)}
                  onPick={(sku) =>
                    setLines([
                      ...lines,
                      { skuId: sku.skuId, skuCode: sku.skuCode, name: sku.name, quantity: "1", unitCost: sku.currentCost === null ? "" : String(sku.currentCost), costAfter: null },
                    ])
                  }
                  placeholder="Thêm SKU vào phiếu…"
                />
              </div>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th className="num">Số lượng</th>
                {(costView || editable) && <th className="num">Đơn giá nhập</th>}
                {costView && <th className="num">Thành tiền</th>}
                {costView && r?.status === "COMPLETED" && <th className="num">Giá vốn sau nhập</th>}
                {editable && <th />}
              </tr>
            </thead>
            <tbody>
              {lines.map((l, index) => (
                <tr key={l.skuId}>
                  <td>
                    <span className="mono">{l.skuCode}</span>
                    <div className="muted small">{l.name}</div>
                  </td>
                  <td className="num">
                    {editable ? (
                      <input className="qty" inputMode="numeric" value={l.quantity} onChange={(e) => update(index, { quantity: e.target.value.replace(/\D/g, "") })} />
                    ) : (
                      num(Number(l.quantity))
                    )}
                  </td>
                  {(costView || editable) && (
                    <td className="num">
                      {editable ? (
                        <input className="money" inputMode="numeric" value={l.unitCost} onChange={(e) => update(index, { unitCost: e.target.value.replace(/\D/g, "") })} />
                      ) : (
                        money(l.unitCost === "" ? null : Number(l.unitCost))
                      )}
                    </td>
                  )}
                  {costView && <td className="num">{money(Number(l.quantity || 0) * Number(l.unitCost || 0))}</td>}
                  {costView && r?.status === "COMPLETED" && <td className="num">{money(l.costAfter)}</td>}
                  {editable && (
                    <td>
                      <button className="icon" onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {lines.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    Thêm SKU cần nhập.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="table-foot">
            <span>{lines.length} dòng</span>
            <span>
              Tổng SL <strong>{num(totalQty)}</strong>
              {costView && (
                <>
                  {" "}
                  · Tổng tiền <strong>{money(totalAmount)}</strong>
                </>
              )}
            </span>
          </div>
        </section>
        <section className="card">
          <h2>Thông tin phiếu</h2>
          <label>
            Kho nhập *
            <select value={header.warehouseId} disabled={!editable} onChange={(e) => setHeader({ ...header, warehouseId: e.target.value })}>
              <option value="">Chọn kho</option>
              {(editable ? usable : warehouses.data ?? []).map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nhà cung cấp
            <select value={header.supplierId} disabled={!editable} onChange={(e) => setHeader({ ...header, supplierId: e.target.value })}>
              <option value="">Không chọn</option>
              {(suppliers.data ?? []).map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.name}
                </option>
              ))}
              {r?.supplierId && !(suppliers.data ?? []).some((s) => s.supplierId === r.supplierId) && <option value={r.supplierId}>{r.supplierName}</option>}
            </select>
            {editable && (
              <Link to="/app/suppliers" className="small">
                Quản lý nhà cung cấp
              </Link>
            )}
          </label>
          <label>
            Ghi chú
            <textarea rows={3} maxLength={500} disabled={!editable} value={header.note} onChange={(e) => setHeader({ ...header, note: e.target.value })} />
          </label>
        </section>
      </div>
      {completing && (
        <Modal
          title="Hoàn tất nhập kho?"
          onClose={() => setCompleting(false)}
          footer={
            <>
              <button onClick={() => setCompleting(false)}>Hủy</button>
              <button className="primary" disabled={busy} onClick={() => void complete()}>
                Nhập kho
              </button>
            </>
          }
        >
          <p>
            Cộng <strong>{num(totalQty)}</strong> sản phẩm vào kho và tính lại giá vốn bình quân gia quyền. Phiếu đã nhập không sửa được.
          </p>
          <label>
            Thời điểm nhận hàng
            <input type="datetime-local" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} />
          </label>
        </Modal>
      )}
    </div>
  );
}
