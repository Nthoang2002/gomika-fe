import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Page, Receipt, ReceiptStatus, Supplier, WarehouseDetail } from "../types";
import {
  Alert,
  Badge,
  BASE,
  blank,
  Chips,
  dateTime,
  Empty,
  initials,
  Modal,
  money,
  num,
  PageHead,
  Pager,
  query,
  RECEIPT_STATUS,
  Segmented,
  shortDateTime,
  SkuPicker,
  StatCard,
  useAction,
  useLoad,
} from "../ui";

const TYPE_LABEL = { SUPPLIER: "Nhập từ nhà cung cấp", OTHER: "Nhập khác" } as const;

const ACTIVITY_LABEL: Record<string, string> = {
  PURCHASE_RECEIPT_CREATED: "Tạo phiếu nhập",
  PURCHASE_RECEIPT_UPDATED: "Sửa phiếu nhập",
  PURCHASE_RECEIPT_CONFIRMED: "Xác nhận phiếu",
  PURCHASE_RECEIPT_RECEIVED: "Ghi nhận nhận hàng",
  PURCHASE_RECEIPT_COMPLETED: "Hoàn tất nhập hàng",
  PURCHASE_RECEIPT_SHORT_CLOSED: "Hủy phần chưa nhận",
  PURCHASE_RECEIPT_CANCELLED: "Hủy phiếu",
};

const digits = (value: string) => value.replace(/\D/g, "");
const received = (r: Receipt) => r.receivedGood + r.receivedDamaged;

/** Status pill: an open receipt that already received something shows "Nhận một phần". */
function ReceiptBadge({ r }: { r: Receipt }) {
  if (r.status === "CONFIRMED" && received(r) > 0) return <Badge tone="amber">Nhận một phần</Badge>;
  return <Badge tone={RECEIPT_STATUS[r.status].tone}>{RECEIPT_STATUS[r.status].label}</Badge>;
}

/** Screen 60 · Nhập hàng. */
export function ReceiptsPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [status, setStatus] = useState<ReceiptStatus | "ALL">("ALL");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<{ kind: "cancel" | "receive"; receipt: Receipt } | null>(null);
  const { message, busy, run } = useAction();
  const list = useLoad(
    () => api.get<Page<Receipt>>(`${BASE}/purchase-receipts${query({ status: status === "ALL" ? "" : status, q: search, page, size: 30 })}`),
    [status, search, page],
  );
  const manage = can("STOCK_ADJUST");

  async function confirm(r: Receipt) {
    if (await run(() => api.post(`${BASE}/purchase-receipts/${r.receiptId}/confirm`), `Đã xác nhận ${r.code}.`)) await list.reload();
  }

  return (
    <div>
      <PageHead title="Nhập hàng">
        {manage && (
          <button className="primary" onClick={() => navigate("/app/purchase-receipts/new")}>
            + Tạo phiếu nhập
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      {list.error && <div className="alert error">{list.error}</div>}
      <Chips
        items={[
          { key: "ALL" as const, label: "Phiếu nhập", count: status === "ALL" ? list.data?.totalItems : undefined },
          { key: "DRAFT" as const, label: "Mới" },
          { key: "CONFIRMED" as const, label: "Đã xác nhận" },
          { key: "COMPLETED" as const, label: "Đã nhập hàng" },
          { key: "CANCELLED" as const, label: "Đã hủy" },
        ]}
        value={status}
        onChange={(key) => (setStatus(key), setPage(0))}
      />
      <section className="card flush">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
            setPage(0);
          }}
        >
          <input className="search" placeholder="Tìm mã phiếu hoặc nhà cung cấp" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.items.length === 0 ? (
          <Empty>Chưa có phiếu nhập.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>Phiếu</th>
                <th>Nhà cung cấp · loại</th>
                <th>Kho</th>
                <th>Sản phẩm</th>
                <th className="num">Tổng giá trị</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((r, index) => (
                <tr key={r.receiptId} className="clickable" onClick={() => navigate(`/app/purchase-receipts/${r.receiptId}`)}>
                  <td className="stt">{page * 30 + index + 1}</td>
                  <td>
                    <div className="strong">{r.code}</div>
                    <div className="sub">
                      {shortDateTime(r.createdAt)}
                      {r.createdByName && ` · ${r.createdByName}`}
                    </div>
                  </td>
                  <td>
                    <div>{r.supplierName ?? "—"}</div>
                    <div className="sub">{TYPE_LABEL[r.receiptType]}</div>
                  </td>
                  <td>{r.warehouseName}</td>
                  <td>
                    <div>
                      {r.lines.length} SKU · {num(r.totalQuantity)} sp
                    </div>
                    <div className="sub">
                      {r.lines
                        .slice(0, 2)
                        .map((l) => `${l.skuCode} × ${l.quantity}`)
                        .join(", ")}
                      {r.lines.length > 2 && ", …"}
                    </div>
                  </td>
                  <td className="num strong">{money(r.grandTotal)}</td>
                  <td>
                    <ReceiptBadge r={r} />
                    {r.status === "COMPLETED" && r.receivedAt && <div className="sub">Nhập lúc {shortDateTime(r.receivedAt)}</div>}
                    {r.status === "CONFIRMED" && received(r) > 0 && (
                      <div className="sub">
                        Đã nhận {num(received(r))}/{num(r.totalQuantity)}
                      </div>
                    )}
                  </td>
                  <td className="actions" onClick={(e) => e.stopPropagation()}>
                    {manage && r.status === "DRAFT" && (
                      <button className="link" disabled={busy} onClick={() => void confirm(r)}>
                        Xác nhận
                      </button>
                    )}
                    {manage && r.status === "CONFIRMED" && (
                      <button className="link" onClick={() => setDialog({ kind: "receive", receipt: r })}>
                        Nhập hàng
                      </button>
                    )}
                    {manage && (r.status === "DRAFT" || (r.status === "CONFIRMED" && received(r) === 0)) && (
                      <button className="link danger" onClick={() => setDialog({ kind: "cancel", receipt: r })}>
                        Hủy
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(list.data?.totalPages ?? 1) > 1 && <Pager page={list.data} onPage={setPage} />}
      </section>
      {dialog?.kind === "cancel" && <CancelModal receipt={dialog.receipt} onClose={() => setDialog(null)} onDone={async () => (setDialog(null), await list.reload())} />}
      {dialog?.kind === "receive" && <ReceiveLoader receiptId={dialog.receipt.receiptId} onClose={() => setDialog(null)} onDone={async () => (setDialog(null), await list.reload())} />}
    </div>
  );
}

/** The list rows carry no history; the receive dialog needs the full lines. */
function ReceiveLoader({ receiptId, onClose, onDone }: { receiptId: string; onClose: () => void; onDone: () => void }) {
  const r = useLoad(() => api.get<Receipt>(`${BASE}/purchase-receipts/${receiptId}`), [receiptId]);
  if (!r.data) return null;
  return <ReceiveModal receipt={r.data} onClose={onClose} onDone={onDone} />;
}

/** /app/purchase-receipts/:id → detail (62), or the create form (61) for "new". */
export function ReceiptPage() {
  const { receiptId } = useParams();
  return !receiptId || receiptId === "new" ? <ReceiptFormPage /> : <ReceiptDetailPage receiptId={receiptId} />;
}

interface FormLine {
  skuId: string;
  skuCode: string;
  name: string;
  options: string;
  imageUrl: string | null;
  quantity: string;
  unitCost: string;
  discount: string;
}

/** Screen 61 · Tạo phiếu nhập (also edits a receipt that is still Mới). */
export function ReceiptFormPage() {
  const { receiptId } = useParams();
  const editing = receiptId && receiptId !== "new" ? receiptId : null;
  const navigate = useNavigate();
  const { can, me } = useSession();
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const suppliers = useLoad(() => api.get<Supplier[]>(`${BASE}/suppliers${query({ status: "ACTIVE" })}`), []);
  const existing = useLoad(() => (editing ? api.get<Receipt>(`${BASE}/purchase-receipts/${editing}`) : Promise.resolve(null)), [editing]);
  const { message, busy, run } = useAction();
  const [header, setHeader] = useState({
    supplierId: "",
    warehouseId: "",
    receiptType: "SUPPLIER" as "SUPPLIER" | "OTHER",
    expectedAt: "",
    invoiceNo: "",
    note: "",
    discount: "",
    shippingFee: "",
    costAllocation: "NONE" as "NONE" | "BY_VALUE",
  });
  const [lines, setLines] = useState<FormLine[]>([]);
  const usable = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE" && w.openingLocked);
  const costView = can("COST_VIEW");
  const r = existing.data;

  useEffect(() => {
    if (!r) return;
    setHeader({
      supplierId: r.supplierId ?? "",
      warehouseId: r.warehouseId,
      receiptType: r.receiptType,
      expectedAt: r.expectedAt ?? "",
      invoiceNo: r.invoiceNo ?? "",
      note: r.note ?? "",
      discount: r.discount ? String(r.discount) : "",
      shippingFee: r.shippingFee ? String(r.shippingFee) : "",
      costAllocation: r.costAllocation,
    });
    setLines(
      r.lines.map((l) => ({
        skuId: l.skuId,
        skuCode: l.skuCode,
        name: l.productName ?? l.name,
        options: l.optionValues.join(" · "),
        imageUrl: l.imageUrl,
        quantity: String(l.quantity),
        unitCost: l.unitCost === null ? "" : String(l.unitCost),
        discount: l.discount ? String(l.discount) : "",
      })),
    );
  }, [r]);

  useEffect(() => {
    if (!editing && !header.warehouseId && usable.length > 0) setHeader((h) => ({ ...h, warehouseId: (usable.find((w) => w.isDefault) ?? usable[0]).warehouseId }));
  }, [editing, usable, header.warehouseId]);

  const update = (index: number, patch: Partial<FormLine>) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const lineTotal = (l: FormLine) => Number(l.quantity || 0) * Number(l.unitCost || 0) - Number(l.discount || 0);
  const totalQty = lines.reduce((s, l) => s + Number(l.quantity || 0), 0);
  const goods = lines.reduce((s, l) => s + lineTotal(l), 0);
  const grand = goods - Number(header.discount || 0) + Number(header.shippingFee || 0);

  async function submit(confirm: boolean) {
    const body = {
      supplierId: header.supplierId || null,
      warehouseId: header.warehouseId,
      receiptType: header.receiptType,
      expectedAt: header.expectedAt || null,
      invoiceNo: blank(header.invoiceNo),
      note: blank(header.note),
      discount: Number(header.discount || 0),
      shippingFee: Number(header.shippingFee || 0),
      costAllocation: header.costAllocation,
      confirm,
      lines: lines.map((l) => ({ skuId: l.skuId, quantity: Number(l.quantity || 0), unitCost: Number(l.unitCost || 0), discount: Number(l.discount || 0) })),
    };
    let saved: Receipt | null = null;
    const ok = await run(async () => {
      saved = editing ? await api.put<Receipt>(`${BASE}/purchase-receipts/${editing}`, body) : await api.post<Receipt>(`${BASE}/purchase-receipts`, body);
      if (editing && confirm) saved = await api.post<Receipt>(`${BASE}/purchase-receipts/${editing}/confirm`);
    });
    if (ok && saved) navigate(`/app/purchase-receipts/${(saved as Receipt).receiptId}`, { replace: true });
  }

  if (existing.error) return <div className="alert error">{existing.error}</div>;
  if (editing && !r) return <div className="muted">Đang tải…</div>;
  if (r && r.status !== "DRAFT") return <div className="alert warn">Chỉ sửa được phiếu ở trạng thái Mới.</div>;
  const valid = lines.length > 0 && !!header.warehouseId && lines.every((l) => Number(l.quantity) > 0);

  return (
    <div>
      <PageHead title={editing ? `Sửa phiếu nhập ${r?.code ?? ""}` : "Tạo phiếu nhập"} />
      <Alert message={message} />
      {!editing && usable.length === 0 && warehouses.data && <div className="alert warn">Chưa có kho nào chốt tồn đầu kỳ; chốt tồn đầu kỳ trước khi nhập hàng.</div>}
      <div className="receipt-form-grid">
        <div>
          <section className="card">
            <h3 className="card-title">Thông tin chung</h3>
            <div className="form-grid three">
              <label>
                Mã phiếu nhập
                <input disabled value={r?.code ?? "Tự sinh khi lưu"} />
              </label>
              <label>
                Nhà cung cấp
                <select value={header.supplierId} onChange={(e) => setHeader({ ...header, supplierId: e.target.value })}>
                  <option value="">Không chọn</option>
                  {(suppliers.data ?? []).map((s) => (
                    <option key={s.supplierId} value={s.supplierId}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Kho nhận *
                <select value={header.warehouseId} onChange={(e) => setHeader({ ...header, warehouseId: e.target.value })}>
                  <option value="">Chọn kho</option>
                  {usable.map((w) => (
                    <option key={w.warehouseId} value={w.warehouseId}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Loại nhập *
                <select value={header.receiptType} onChange={(e) => setHeader({ ...header, receiptType: e.target.value as "SUPPLIER" | "OTHER" })}>
                  <option value="SUPPLIER">Nhập từ nhà cung cấp</option>
                  <option value="OTHER">Nhập khác</option>
                </select>
              </label>
              <label>
                Ngày nhập dự kiến
                <input type="date" value={header.expectedAt} onChange={(e) => setHeader({ ...header, expectedAt: e.target.value })} />
              </label>
              <label>
                Ngày tạo · người tạo
                <input disabled value={`${dateTime(r?.createdAt ?? new Date().toISOString())} · ${r?.createdByName ?? me?.fullName ?? ""}`} />
              </label>
            </div>
          </section>
          <section className="card flush">
            <div className="toolbar">
              <h3 className="card-title" style={{ margin: 0 }}>
                Sản phẩm nhập *
              </h3>
            </div>
            <div className="toolbar" style={{ paddingTop: 0 }}>
              <div className="grow">
                <SkuPicker
                  kind="STANDARD"
                  exclude={lines.map((l) => l.skuId)}
                  placeholder="Tìm theo tên sản phẩm, SKU hoặc mã vạch để thêm"
                  onPick={(sku) =>
                    setLines([
                      ...lines,
                      {
                        skuId: sku.skuId,
                        skuCode: sku.skuCode,
                        name: sku.name,
                        options: (sku.optionValues ?? []).join(" · "),
                        imageUrl: sku.imageUrl,
                        quantity: "1",
                        unitCost: sku.currentCost === null ? "" : String(sku.currentCost),
                        discount: "",
                      },
                    ])
                  }
                />
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Sản phẩm · phân loại</th>
                  <th>SKU nội bộ</th>
                  <th className="num">SL nhập *</th>
                  <th className="num">Đơn giá nhập</th>
                  <th className="num">Chiết khấu</th>
                  <th className="num">Thành tiền</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, index) => (
                  <tr key={l.skuId}>
                    <td>
                      <div className="cell-main">
                        {l.imageUrl ? <img className="thumb" src={l.imageUrl} alt="" /> : <span className="thumb">{initials(l.name)}</span>}
                        <div>
                          <div>{l.name}</div>
                          {l.options && <div className="sub">{l.options}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="strong">{l.skuCode}</td>
                    <td className="num">
                      <input className="qty" inputMode="numeric" value={l.quantity} onChange={(e) => update(index, { quantity: digits(e.target.value) })} />
                    </td>
                    <td className="num">
                      <input className="money" inputMode="numeric" value={l.unitCost} onChange={(e) => update(index, { unitCost: digits(e.target.value) })} />
                    </td>
                    <td className="num">
                      <input className="money" inputMode="numeric" placeholder="0" value={l.discount} onChange={(e) => update(index, { discount: digits(e.target.value) })} />
                    </td>
                    <td className="num strong">{money(lineTotal(l))}</td>
                    <td>
                      <button type="button" className="icon" onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lines.length === 0 && <div className="empty-box">Chưa có sản phẩm. Tìm và chọn SKU ở ô phía trên.</div>}
          </section>
          <section className="card">
            <h3 className="card-title">Thông tin bổ sung</h3>
            <div className="form-grid">
              <label>
                Số hóa đơn nhà cung cấp
                <input maxLength={50} placeholder="Ví dụ: 0001234" value={header.invoiceNo} onChange={(e) => setHeader({ ...header, invoiceNo: e.target.value })} />
              </label>
              <label>
                Tệp đính kèm
                <input disabled placeholder="Ảnh hóa đơn, chứng từ (sắp hỗ trợ)" />
              </label>
              <label className="full">
                Ghi chú
                <textarea rows={3} maxLength={500} placeholder="Ghi chú cho phiếu nhập" value={header.note} onChange={(e) => setHeader({ ...header, note: e.target.value })} />
              </label>
            </div>
            <div className="empty-box" style={{ textAlign: "left" }}>
              <strong>Thanh toán nhà cung cấp</strong> (phương thức, số tiền đã trả, công nợ) chưa có trong phạm vi hiện tại; sẽ bổ sung khi có module tài chính.
            </div>
          </section>
        </div>
        <aside className="card receipt-summary">
          <h3 className="card-title">Tổng kết phiếu</h3>
          <div className="sum-row">
            <span>Tổng số lượng</span>
            <strong>{num(totalQty)}</strong>
          </div>
          <div className="sum-row">
            <span>Tổng tiền hàng</span>
            <strong>{money(goods)}</strong>
          </div>
          <label className="inline-field">
            <span>Chiết khấu toàn phiếu</span>
            <input className="money" inputMode="numeric" placeholder="0" value={header.discount} onChange={(e) => setHeader({ ...header, discount: digits(e.target.value) })} />
          </label>
          <label className="inline-field">
            <span>Phí vận chuyển</span>
            <input className="money" inputMode="numeric" placeholder="0" value={header.shippingFee} onChange={(e) => setHeader({ ...header, shippingFee: digits(e.target.value) })} />
          </label>
          {costView && (
            <label>
              Phân bổ chiết khấu phiếu & phí ship vào giá vốn
              <select value={header.costAllocation} onChange={(e) => setHeader({ ...header, costAllocation: e.target.value as "NONE" | "BY_VALUE" })}>
                <option value="NONE">Không phân bổ (mặc định)</option>
                <option value="BY_VALUE">Phân bổ theo giá trị dòng</option>
              </select>
              <span className="hint">
                {header.costAllocation === "NONE" ? "Chỉ tính chiết khấu dòng vào giá vốn; chiết khấu phiếu và phí ship không vào giá vốn." : "Chiết khấu phiếu và phí ship chia theo tỷ lệ thành tiền từng dòng."}
              </span>
            </label>
          )}
          <div className="sum-row total">
            <span>Tổng giá trị phiếu</span>
            <span className="green-text big">{money(grand)}</span>
          </div>
          <button className="primary block" disabled={busy || !valid} onClick={() => void submit(false)}>
            {editing ? "Lưu phiếu (Mới)" : "Tạo phiếu (Mới)"}
          </button>
          <button className="block" disabled={busy || !valid} onClick={() => void submit(true)}>
            {editing ? "Lưu và xác nhận phiếu" : "Tạo và xác nhận phiếu"}
          </button>
          <button className="link block" onClick={() => navigate(editing ? `/app/purchase-receipts/${editing}` : "/app/purchase-receipts")}>
            Hủy
          </button>
          <p className="hint">Tạo phiếu chưa làm thay đổi tồn kho. Tồn chỉ tăng khi bấm Nhận hàng.</p>
        </aside>
      </div>
    </div>
  );
}

type Tab = "lines" | "receivings" | "costs" | "activity";

/** Screen 62 · Chi tiết phiếu nhập, with the dialogs of screens 63–65. */
function ReceiptDetailPage({ receiptId }: { receiptId: string }) {
  const { can } = useSession();
  const navigate = useNavigate();
  const receipt = useLoad(() => api.get<Receipt>(`${BASE}/purchase-receipts/${receiptId}`), [receiptId]);
  const [tab, setTab] = useState<Tab>("lines");
  const [dialog, setDialog] = useState<"receive" | "close" | "cancel" | null>(null);
  const { message, busy, run } = useAction();
  const r = receipt.data;
  if (receipt.error) return <div className="alert error">{receipt.error}</div>;
  if (!r) return <div className="muted">Đang tải…</div>;
  const manage = can("STOCK_ADJUST");
  const costView = r.totalAmount !== null;
  const partial = received(r) > 0;
  const done = (s: string | null) => (s ? "done" : "");

  async function confirm() {
    await run(async () => receipt.setData(await api.post<Receipt>(`${BASE}/purchase-receipts/${r!.receiptId}/confirm`)), "Đã xác nhận phiếu. Có thể nhận hàng.");
  }
  const reloaded = (text: string) => async (next: Receipt) => {
    setDialog(null);
    receipt.setData(next);
    await run(async () => undefined, text);
  };

  return (
    <div>
      <Link className="back" to="/app/purchase-receipts">
        ← Nhập hàng
      </Link>
      <PageHead title={`Phiếu nhập ${r.code}`}>
        {manage && r.status === "DRAFT" && (
          <>
            <button className="danger" onClick={() => setDialog("cancel")}>
              Hủy phiếu
            </button>
            <button onClick={() => navigate(`/app/purchase-receipts/${r.receiptId}/edit`)}>Sửa phiếu</button>
            <button className="primary" disabled={busy} onClick={() => void confirm()}>
              Xác nhận phiếu
            </button>
          </>
        )}
        {manage && r.status === "CONFIRMED" && (
          <>
            {partial ? (
              <button className="danger" onClick={() => setDialog("close")}>
                Hủy phần chưa nhận
              </button>
            ) : (
              <button className="danger" onClick={() => setDialog("cancel")}>
                Hủy phiếu
              </button>
            )}
            <button className="primary" onClick={() => setDialog("receive")}>
              Nhận hàng
            </button>
          </>
        )}
      </PageHead>
      <Alert message={message} />
      {r.status === "CANCELLED" && <div className="alert error">Phiếu đã hủy{r.cancelReason ? `: ${r.cancelReason}` : "."}</div>}
      {r.shortClosedAt && (
        <div className="alert warn">
          Đã hủy phần chưa nhận ({num(r.totalQuantity - received(r))} sp) lúc {dateTime(r.shortClosedAt)}
          {r.shortCloseNote ? `: ${r.shortCloseNote}` : "."}
        </div>
      )}
      <div className="stats">
        <StatCard label="Trạng thái" value={<ReceiptBadge r={r} />} />
        <StatCard
          label="Nhà cung cấp · Kho"
          value={
            <span className="stat-text">
              {r.supplierName ?? "Không chọn"} · {r.warehouseName}
            </span>
          }
        />
        <StatCard label="Đã nhận / đặt" value={`${num(received(r))} / ${num(r.totalQuantity)}`} />
        {costView && <StatCard label="Tổng giá trị phiếu" value={money(r.grandTotal)} tone="green" />}
      </div>
      <section className="card">
        <div className="stepper">
          <div className="step done">
            <span className="dot">1</span>
            <div>
              <div className="strong">Mới</div>
              <div className="sub">{shortDateTime(r.createdAt)}</div>
            </div>
          </div>
          <span className={`step-line ${done(r.confirmedAt)}`} />
          <div className={`step ${done(r.confirmedAt)}`}>
            <span className="dot">2</span>
            <div>
              <div className="strong">Đã xác nhận</div>
              <div className="sub">{r.confirmedAt ? shortDateTime(r.confirmedAt) : "—"}</div>
            </div>
          </div>
          <span className={`step-line ${r.status === "COMPLETED" ? "done" : r.status === "CANCELLED" ? "cancelled" : ""}`} />
          {r.status === "CANCELLED" ? (
            <div className="step cancelled">
              <span className="dot">×</span>
              <div>
                <div className="strong">Đã hủy</div>
                <div className="sub">{shortDateTime(r.cancelledAt)}</div>
              </div>
            </div>
          ) : (
            <div className={`step ${r.status === "COMPLETED" ? "done" : ""}`}>
              <span className="dot">3</span>
              <div>
                <div className="strong">Đã nhập hàng</div>
                <div className="sub">{r.status === "COMPLETED" ? shortDateTime(r.receivedAt ?? r.shortClosedAt) : partial ? `Đã nhận ${num(received(r))}/${num(r.totalQuantity)}` : "—"}</div>
              </div>
            </div>
          )}
        </div>
        <div className="receipt-meta">
          {TYPE_LABEL[r.receiptType]} · Tạo {shortDateTime(r.createdAt)}
          {r.createdByName && ` bởi ${r.createdByName}`}
          {r.invoiceNo && ` · Hóa đơn ${r.invoiceNo}`}
          {r.expectedAt && ` · Dự kiến ${r.expectedAt.split("-").reverse().join("/")}`}
          {r.note && <div className="sub">Ghi chú: {r.note}</div>}
        </div>
      </section>
      <Segmented
        items={[
          { key: "lines" as Tab, label: "Sản phẩm", count: r.lines.length },
          { key: "receivings" as Tab, label: "Lịch sử nhận hàng", count: r.receivings.length },
          ...(costView ? [{ key: "costs" as Tab, label: "Thay đổi giá vốn", count: r.costChanges.length }] : []),
          { key: "activity" as Tab, label: "Nhật ký thao tác", count: r.activity.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "lines" && <LinesTable r={r} />}
      {tab === "receivings" && (
        <section className="card flush">
          {r.receivings.length === 0 ? (
            <Empty>Chưa nhận hàng lần nào.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Thời điểm</th>
                  <th>Người nhận</th>
                  <th>Chi tiết</th>
                  <th className="num">Hàng tốt</th>
                  <th className="num">Hàng lỗi</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {r.receivings.map((v) => (
                  <tr key={v.receivingId}>
                    <td>{dateTime(v.receivedAt)}</td>
                    <td>{v.createdByName ?? "—"}</td>
                    <td>
                      {v.lines.map((l) => (
                        <div key={l.lineId} className="sub">
                          {l.skuCode}: {l.good} tốt{l.damaged > 0 && `, ${l.damaged} lỗi`}
                        </div>
                      ))}
                    </td>
                    <td className="num strong">{num(v.totalGood)}</td>
                    <td className={`num ${v.totalDamaged > 0 ? "red-text" : ""}`}>{num(v.totalDamaged)}</td>
                    <td>{v.note ?? <span className="muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      {tab === "costs" && (
        <section className="card flush">
          {r.costChanges.length === 0 ? (
            <Empty>Phiếu chưa làm thay đổi giá vốn.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>SKU nội bộ</th>
                  <th>Sản phẩm</th>
                  <th className="num">Giá vốn trước</th>
                  <th className="num">Giá vốn sau</th>
                  <th>Hiệu lực từ</th>
                </tr>
              </thead>
              <tbody>
                {r.costChanges.map((c, i) => (
                  <tr key={i}>
                    <td className="strong">{c.skuCode}</td>
                    <td>{c.name}</td>
                    <td className="num">{money(c.costBefore)}</td>
                    <td className="num strong">{money(c.costAfter)}</td>
                    <td>{dateTime(c.effectiveFrom)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      {tab === "activity" && (
        <section className="card">
          <ul className="timeline">
            {r.activity.map((a, i) => (
              <li key={i}>
                <div>
                  <strong>{ACTIVITY_LABEL[a.action] ?? a.action}</strong> <span className="muted small">{dateTime(a.at)}</span>
                </div>
                <div className="muted small">{a.actorName ?? "Hệ thống"}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {dialog === "receive" && <ReceiveModal receipt={r} onClose={() => setDialog(null)} onDone={reloaded("Đã ghi nhận nhận hàng. Tồn kho và giá vốn đã cập nhật.")} />}
      {dialog === "close" && <CloseShortModal receipt={r} onClose={() => setDialog(null)} onDone={reloaded("Đã hủy phần chưa nhận và đóng phiếu.")} />}
      {dialog === "cancel" && <CancelModal receipt={r} onClose={() => setDialog(null)} onDone={reloaded("Đã hủy phiếu.")} />}
    </div>
  );
}

function LinesTable({ r }: { r: Receipt }) {
  const costView = r.totalAmount !== null;
  const cols = costView ? 9 : 6;
  return (
    <section className="card flush">
      <table>
        <thead>
          <tr>
            <th>Sản phẩm · phân loại</th>
            <th>SKU nội bộ</th>
            <th className="num">Đặt</th>
            <th className="num">Nhận tốt</th>
            <th className="num">Lỗi</th>
            <th className="num">Còn phải nhận</th>
            {costView && (
              <>
                <th className="num">Đơn giá · CK</th>
                <th className="num">Thành tiền</th>
                <th className="num">Giá vốn nhập / sp</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {r.lines.map((l) => {
            const remaining = r.shortClosedAt || r.status === "CANCELLED" ? 0 : l.quantity - l.receivedGood - l.receivedDamaged;
            return (
              <tr key={l.lineId}>
                <td>
                  <div className="cell-main">
                    {l.imageUrl ? <img className="thumb" src={l.imageUrl} alt="" /> : <span className="thumb">{initials(l.productName ?? l.name)}</span>}
                    <div>
                      <div>{l.productName ?? l.name}</div>
                      {l.optionValues.length > 0 && <div className="sub">{l.optionValues.join(" · ")}</div>}
                    </div>
                  </div>
                </td>
                <td>
                  <Link className="strong" to={`/app/stock/${l.skuId}`}>
                    {l.skuCode}
                  </Link>
                </td>
                <td className="num">{num(l.quantity)}</td>
                <td className="num strong green-text">{num(l.receivedGood)}</td>
                <td className={`num ${l.receivedDamaged > 0 ? "red-text" : ""}`}>{num(l.receivedDamaged)}</td>
                <td className={`num ${remaining > 0 ? "amber-text strong" : ""}`}>{num(remaining)}</td>
                {costView && (
                  <>
                    <td className="num">
                      {money(l.unitCost)}
                      {(l.discount ?? 0) > 0 && <div className="sub">CK {money(l.discount)}</div>}
                    </td>
                    <td className="num strong">{money(l.amount)}</td>
                    <td className="num">{money(l.landedCost)}</td>
                  </>
                )}
              </tr>
            );
          })}
          <tr className="sum">
            <td colSpan={2}>Tổng số lượng</td>
            <td className="num">{num(r.totalQuantity)}</td>
            <td className="num">{num(r.receivedGood)}</td>
            <td className="num">{num(r.receivedDamaged)}</td>
            <td colSpan={cols - 5} />
          </tr>
          {costView &&
            (
              [
                ["Tổng tiền hàng", r.totalAmount],
                ["Chiết khấu toàn phiếu", -(r.discount ?? 0)],
                ["Phí vận chuyển", r.shippingFee],
              ] as [string, number][]
            ).map(([label, value]) => (
              <tr key={label} className="sum">
                <td colSpan={7}>{label}</td>
                <td className="num">{money(value)}</td>
                <td />
              </tr>
            ))}
          {costView && (
            <tr className="sum total">
              <td colSpan={7}>Tổng giá trị phiếu</td>
              <td className="num green-text">{money(r.grandTotal)}</td>
              <td />
            </tr>
          )}
        </tbody>
      </table>
      <div className="table-foot">
        <span>
          Chỉ hàng tốt được cộng vào tồn có thể bán; hàng lỗi ghi riêng. Phân bổ vào giá vốn:{" "}
          {r.costAllocation === "BY_VALUE" ? "chiết khấu phiếu và phí ship chia theo giá trị dòng." : "không phân bổ chiết khấu phiếu và phí ship."}
        </span>
      </div>
    </section>
  );
}

/** Screen 63 · Nhận hàng: good and damaged units per line, any number of times. */
function ReceiveModal({ receipt: r, onClose, onDone }: { receipt: Receipt; onClose: () => void; onDone: (next: Receipt) => void }) {
  const { message, busy, run } = useAction();
  const open = useMemo(() => r.lines.filter((l) => l.quantity - l.receivedGood - l.receivedDamaged > 0), [r]);
  const [qty, setQty] = useState<Record<string, { good: string; damaged: string }>>(() =>
    Object.fromEntries(open.map((l) => [l.lineId, { good: String(l.quantity - l.receivedGood - l.receivedDamaged), damaged: "" }])),
  );
  const [note, setNote] = useState("");
  const total = Object.values(qty).reduce((s, q) => s + Number(q.good || 0) + Number(q.damaged || 0), 0);

  async function submit() {
    let next: Receipt | null = null;
    const ok = await run(async () => {
      next = await api.post<Receipt>(`${BASE}/purchase-receipts/${r.receiptId}/receive`, {
        note: blank(note),
        lines: open.map((l) => ({ lineId: l.lineId, good: Number(qty[l.lineId]?.good || 0), damaged: Number(qty[l.lineId]?.damaged || 0) })),
      });
    });
    if (ok && next) onDone(next);
  }

  return (
    <Modal
      title={`Nhận hàng · ${r.code}`}
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" disabled={busy || total === 0} onClick={() => void submit()}>
            Ghi nhận nhận hàng
          </button>
        </>
      }
    >
      <Alert message={message} />
      <p className="muted small" style={{ marginTop: 0 }}>
        Nhập số hàng tốt và hàng lỗi đã nhận lần này. Có thể nhận nhiều lần cho tới khi đủ.
      </p>
      {open.map((l) => {
        const remaining = l.quantity - l.receivedGood - l.receivedDamaged;
        const q = qty[l.lineId] ?? { good: "", damaged: "" };
        const over = Number(q.good || 0) + Number(q.damaged || 0) > remaining;
        return (
          <div key={l.lineId} className="receive-line">
            <div className="receive-sku">
              <div className="strong">{l.skuCode}</div>
              <div className="sub">{l.productName ?? l.name}</div>
            </div>
            <label>
              {l.skuCode} · hàng tốt (còn {remaining})
              <input inputMode="numeric" value={q.good} onChange={(e) => setQty({ ...qty, [l.lineId]: { ...q, good: digits(e.target.value) } })} />
              {l.landedCost !== null && <span className="hint">Giá vốn nhập {money(l.landedCost)}/sp</span>}
            </label>
            <label>
              {l.skuCode} · hàng lỗi
              <input inputMode="numeric" placeholder="0" value={q.damaged} onChange={(e) => setQty({ ...qty, [l.lineId]: { ...q, damaged: digits(e.target.value) } })} />
              <span className="hint">Không cộng vào tồn có thể bán</span>
            </label>
            {over && <div className="red-text small full">Vượt số còn phải nhận ({remaining}).</div>}
          </div>
        );
      })}
      <label>
        Ghi chú nhận hàng
        <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
    </Modal>
  );
}

/** Screen 64 · Hủy phần chưa nhận. */
function CloseShortModal({ receipt: r, onClose, onDone }: { receipt: Receipt; onClose: () => void; onDone: (next: Receipt) => void }) {
  const { message, busy, run } = useAction();
  const [reason, setReason] = useState("");
  const missing = r.totalQuantity - received(r);
  async function submit() {
    let next: Receipt | null = null;
    const ok = await run(async () => {
      next = await api.post<Receipt>(`${BASE}/purchase-receipts/${r.receiptId}/close-short`, { reason: blank(reason) });
    });
    if (ok && next) onDone(next);
  }
  return (
    <Modal
      title={`Hủy phần chưa nhận · ${r.code}?`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Đóng</button>
          <button className="danger-solid" disabled={busy} onClick={() => void submit()}>
            Hủy phần chưa nhận
          </button>
        </>
      }
    >
      <Alert message={message} />
      <p style={{ marginTop: 0 }}>
        Phiếu đã nhận <strong>{num(received(r))}</strong>/{num(r.totalQuantity)} sp. <strong>{num(missing)}</strong> sp còn lại sẽ không nhận nữa và phiếu chuyển sang Đã nhập hàng. Tồn kho và giá vốn đã ghi nhận giữ nguyên.
      </p>
      <label>
        Lý do
        <textarea rows={2} maxLength={500} placeholder="Ví dụ: NCC giao thiếu, hết hàng" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
    </Modal>
  );
}

/** Screen 65 · Hủy phiếu (only while nothing has been received). */
function CancelModal({ receipt: r, onClose, onDone }: { receipt: Receipt; onClose: () => void; onDone: (next: Receipt) => void }) {
  const { message, busy, run } = useAction();
  const [reason, setReason] = useState("");
  async function submit() {
    let next: Receipt | null = null;
    const ok = await run(async () => {
      next = await api.post<Receipt>(`${BASE}/purchase-receipts/${r.receiptId}/cancel`, { reason: reason.trim() });
    });
    if (ok && next) onDone(next);
  }
  return (
    <Modal
      title={`Hủy ${r.code}?`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Đóng</button>
          <button className="danger-solid" disabled={busy || !reason.trim()} onClick={() => void submit()}>
            Hủy phiếu
          </button>
        </>
      }
    >
      <Alert message={message} />
      <p style={{ marginTop: 0 }}>Phiếu chưa nhận hàng nên hủy không ảnh hưởng tồn kho hay giá vốn. Thao tác này không hoàn tác được.</p>
      <label>
        Lý do hủy *
        <textarea rows={2} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
    </Modal>
  );
}
