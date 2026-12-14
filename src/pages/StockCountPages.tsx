import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Page, Sku, SkuStock, StockCount, StockCountStatus, StockCountSummary, StockPage, WarehouseDetail } from "../types";
import { Alert, Badge, BASE, blank, dateTime, Empty, initials, Modal, num, PageHead, Pager, query, Segmented, shortDateTime, SkuPicker, useAction, useLoad } from "../ui";

const STATUS: Record<StockCountStatus, { label: string; tone: string }> = {
  COUNTING: { label: "Đang kiểm", tone: "blue" },
  COMPLETED: { label: "Đã chốt", tone: "green" },
  CANCELLED: { label: "Đã hủy", tone: "red" },
};

const COUNTS = `${BASE}/inventory/stock-counts`;

/** "Phiếu kiểm n | Đếm KK-…" tabs shared by the list and the count screen. */
function CountTabs({ total, open, active }: { total: number | undefined; open: StockCountSummary | null; active: string }) {
  const navigate = useNavigate();
  return (
    <Segmented
      items={[
        { key: "list", label: "Phiếu kiểm", count: total },
        ...(open ? [{ key: open.countId, label: open.status === "COUNTING" ? `Đếm ${open.code}` : open.code }] : []),
      ]}
      value={active}
      onChange={(key) => navigate(key === "list" ? "/app/stock-counts" : `/app/stock-counts/${key}`)}
    />
  );
}

/** Screen 66 · Kiểm kê, with the create dialog of screen 67. */
export function StockCountsPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const list = useLoad(() => api.get<Page<StockCountSummary>>(`${COUNTS}${query({ page, size: 30 })}`), [page]);
  const open = useLoad(() => api.get<Page<StockCountSummary>>(`${COUNTS}${query({ status: "COUNTING", size: 1 })}`), []);
  const items = list.data?.items ?? [];
  return (
    <div>
      <PageHead title="Kiểm kê">
        {can("STOCK_ADJUST") && (
          <button className="primary" onClick={() => setCreating(true)}>
            + Tạo phiếu kiểm
          </button>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <CountTabs total={list.data?.totalItems} open={open.data?.items[0] ?? null} active="list" />
      <section className="card flush">
        {list.data && items.length === 0 ? (
          <Empty>Chưa có phiếu kiểm kê. Tạo phiếu để bắt đầu đếm hàng trong kho.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>Phiếu</th>
                <th>Kho</th>
                <th className="num">Đã đếm</th>
                <th className="num">Lệch</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((c, index) => (
                <tr key={c.countId} className="clickable" onClick={() => navigate(`/app/stock-counts/${c.countId}`)}>
                  <td className="stt">{page * 30 + index + 1}</td>
                  <td>
                    <div className="strong">{c.code}</div>
                    <div className="sub">
                      {shortDateTime(c.createdAt)}
                      {c.createdByName && ` · ${c.createdByName}`}
                    </div>
                  </td>
                  <td>{c.warehouseName}</td>
                  <td className="num">{num(c.countedSkus)} SKU</td>
                  <td className={`num ${c.diffUnits > 0 ? "strong red-text" : ""}`}>{num(c.diffUnits)}</td>
                  <td>
                    <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>
                    {c.closedAt && <div className="sub">Chốt {shortDateTime(c.closedAt)}</div>}
                  </td>
                  <td className="actions">
                    <Link className="strong" to={`/app/stock-counts/${c.countId}`} onClick={(e) => e.stopPropagation()}>
                      {c.status === "COUNTING" && can("STOCK_ADJUST") ? "Tiếp tục đếm" : "Xem"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {items.length > 0 && (
          <div className="table-foot">
            <span>{num(list.data?.totalItems ?? 0)} phiếu</span>
          </div>
        )}
        {(list.data?.totalPages ?? 1) > 1 && <Pager page={list.data} onPage={setPage} />}
      </section>
      {creating && <CreateCountModal onClose={() => setCreating(false)} onCreated={(c) => navigate(`/app/stock-counts/${c.summary.countId}`)} />}
    </div>
  );
}

function CreateCountModal({ onClose, onCreated }: { onClose: () => void; onCreated: (count: StockCount) => void }) {
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const usable = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE" && w.openingLocked);
  const [warehouseId, setWarehouseId] = useState("");
  const { message, busy, run } = useAction();
  useEffect(() => {
    if (!warehouseId && usable.length > 0) setWarehouseId((usable.find((w) => w.isDefault) ?? usable[0]).warehouseId);
  }, [usable, warehouseId]);
  async function submit() {
    let created: StockCount | null = null;
    const ok = await run(async () => {
      created = await api.post<StockCount>(COUNTS, { warehouseId });
    });
    if (ok && created) onCreated(created);
  }
  return (
    <Modal
      title="Tạo phiếu kiểm kê"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" disabled={busy || !warehouseId} onClick={() => void submit()}>
            Tạo và bắt đầu đếm
          </button>
        </>
      }
    >
      <Alert message={message} />
      <label>
        Kho *
        <select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
          {usable.length === 0 && <option value="">Chưa có kho chốt tồn đầu kỳ</option>}
          {usable.map((w) => (
            <option key={w.warehouseId} value={w.warehouseId}>
              {w.name}
            </option>
          ))}
        </select>
        <span className="hint">Chỉ kiểm được kho đã khai báo tồn đầu kỳ.</span>
      </label>
    </Modal>
  );
}

interface Row {
  skuId: string;
  skuCode: string;
  name: string;
  options: string;
  imageUrl: string | null;
  systemQty: number;
  counted: string;
  note: string;
  saved: boolean;
  adjustmentCode: string | null;
}

/** Counting screen ("Đếm KK-…") with the close dialog of screen 68. */
export function StockCountPage() {
  const { countId = "" } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const count = useLoad(() => api.get<StockCount>(`${COUNTS}/${countId}`), [countId]);
  const total = useLoad(() => api.get<Page<StockCountSummary>>(`${COUNTS}${query({ size: 1 })}`), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<"close" | "cancel" | null>(null);
  const { message, busy, run } = useAction();
  const c = count.data;
  const editable = can("STOCK_ADJUST") && c?.summary.status === "COUNTING";

  useEffect(() => {
    if (!c) return;
    setRows(
      c.lines.map((l) => ({
        skuId: l.skuId,
        skuCode: l.skuCode,
        name: l.productName ?? l.name,
        options: l.optionValues.join(" · "),
        imageUrl: l.imageUrl,
        systemQty: l.systemQty,
        counted: String(l.countedQty),
        note: l.note ?? "",
        saved: true,
        adjustmentCode: l.adjustmentCode,
      })),
    );
    setRemoved([]);
  }, [c]);

  const dirty = removed.length > 0 || rows.some((r) => !r.saved);
  const counted = rows.filter((r) => r.counted !== "");
  const diffs = counted.filter((r) => Number(r.counted) !== r.systemQty);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? rows.filter((r) => r.skuCode.toLowerCase().includes(term) || r.name.toLowerCase().includes(term)) : rows;
  }, [rows, q]);

  function update(skuId: string, patch: Partial<Row>) {
    setRows((all) => all.map((r) => (r.skuId === skuId ? { ...r, ...patch, saved: false } : r)));
  }

  async function addAll() {
    if (!c) return;
    await run(async () => {
      const stock = await api.get<StockPage>(`${BASE}/inventory/stock${query({ warehouseId: c.summary.warehouseId, size: 200 })}`);
      const have = new Set(rows.map((r) => r.skuId));
      const extra: Row[] = stock.items
        .filter((s) => s.kind !== "BUNDLE" && !have.has(s.skuId))
        .map((s) => ({
          skuId: s.skuId,
          skuCode: s.skuCode,
          name: s.productName ?? s.name,
          options: (s.optionValues ?? []).join(" · "),
          imageUrl: s.imageUrl,
          systemQty: s.onHand,
          counted: "",
          note: "",
          saved: false,
          adjustmentCode: null,
        }));
      setRows([...rows, ...extra]);
    });
  }

  /** A SKU picked by search or barcode shows its real on-hand in this warehouse right away (BUG-UI-02). */
  async function addSku(sku: Sku) {
    if (!c) return;
    await run(async () => {
      const stock = await api.get<SkuStock>(`${BASE}/inventory/stock/${sku.skuId}`);
      const systemQty = stock.warehouses.find((w) => w.warehouseId === c.summary.warehouseId)?.onHand ?? 0;
      const row: Row = { skuId: sku.skuId, skuCode: sku.skuCode, name: sku.name, options: (sku.optionValues ?? []).join(" · "), imageUrl: sku.imageUrl, systemQty, counted: "", note: "", saved: false, adjustmentCode: null };
      setRows((all) => (all.some((r) => r.skuId === sku.skuId) ? all : [row, ...all]));
    });
  }

  async function save(): Promise<boolean> {
    if (!c) return false;
    const lines = [
      ...rows.filter((r) => !r.saved).map((r) => ({ skuId: r.skuId, countedQty: r.counted === "" ? null : Number(r.counted), note: blank(r.note) })),
      ...removed.map((skuId) => ({ skuId, countedQty: null, note: null })),
    ];
    if (lines.length === 0) return true;
    return run(async () => count.setData(await api.put<StockCount>(`${COUNTS}/${c.summary.countId}/lines`, { lines })), "Đã lưu số đếm.");
  }

  if (count.error) return <div className="alert error">{count.error}</div>;
  if (!c) return <div className="muted">Đang tải…</div>;
  const s = c.summary;

  return (
    <div>
      <PageHead title="Kiểm kê">
        {editable && (
          <>
            <button className="danger" onClick={() => setDialog("cancel")}>
              Hủy phiếu
            </button>
            <button disabled={busy || !dirty} onClick={() => void save()}>
              Lưu số đếm
            </button>
            <button className="primary" disabled={busy || counted.length === 0} onClick={() => setDialog("close")}>
              Chốt kiểm
            </button>
          </>
        )}
      </PageHead>
      <Alert message={message} />
      <CountTabs total={total.data?.totalItems} open={s} active={s.countId} />
      <section className="card count-head">
        <div>
          <div className="strong">
            {s.code} · {s.warehouseName} <Badge tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Badge>
          </div>
          <div className="sub">
            Tạo {dateTime(s.createdAt)}
            {s.createdByName && ` bởi ${s.createdByName}`}
            {s.closedAt && ` · Chốt ${dateTime(s.closedAt)}`}
          </div>
        </div>
        <div className="count-stats">
          <div>
            <span className="sub">Đã đếm</span>
            <strong>{num(counted.length)} SKU</strong>
          </div>
          <div>
            <span className="sub">SKU lệch</span>
            <strong className={diffs.length ? "red-text" : ""}>{num(diffs.length)}</strong>
          </div>
          <div>
            <span className="sub">Tổng lệch</span>
            <strong className={diffs.length ? "red-text" : ""}>{num(diffs.reduce((t, r) => t + Math.abs(Number(r.counted) - r.systemQty), 0))}</strong>
          </div>
        </div>
      </section>
      <section className="card flush">
        <div className="toolbar">
          {editable && (
            <div className="grow">
              <SkuPicker
                kind="STANDARD"
                exclude={rows.map((r) => r.skuId)}
                placeholder="Quét mã vạch hoặc tìm SKU để thêm vào phiếu"
                onPick={(sku) => void addSku(sku)}
              />
            </div>
          )}
          <input className="search" placeholder="Lọc trong phiếu" value={q} onChange={(e) => setQ(e.target.value)} />
          {editable && (
            <button disabled={busy} onClick={() => void addAll()}>
              Thêm tất cả SKU của kho
            </button>
          )}
        </div>
        {rows.length === 0 ? (
          <Empty>{editable ? "Chưa đếm SKU nào. Quét hoặc tìm SKU, hoặc thêm tất cả SKU của kho." : "Phiếu không có SKU nào."}</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>SKU nội bộ</th>
                <th>Sản phẩm</th>
                <th className="num">{s.status === "COUNTING" ? "Tồn hệ thống" : "Tồn lúc chốt"}</th>
                <th className="num">Số đếm</th>
                <th className="num">Lệch</th>
                <th>Ghi chú</th>
                {s.status === "COMPLETED" && <th>Điều chỉnh</th>}
                {editable && <th />}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, index) => {
                const diff = r.counted === "" ? null : Number(r.counted) - r.systemQty;
                return (
                  <tr key={r.skuId} className={r.saved ? "" : "unsaved"}>
                    <td className="stt">{index + 1}</td>
                    <td className="strong">{r.skuCode}</td>
                    <td>
                      <div className="cell-main">
                        {r.imageUrl ? <img className="thumb" src={r.imageUrl} alt="" /> : <span className="thumb">{initials(r.name)}</span>}
                        <div>
                          <div>{r.name}</div>
                          {r.options && <div className="sub">{r.options}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="num">{num(r.systemQty)}</td>
                    <td className="num">
                      {editable ? (
                        <input className="qty" inputMode="numeric" placeholder="—" value={r.counted} onChange={(e) => update(r.skuId, { counted: e.target.value.replace(/\D/g, "") })} />
                      ) : (
                        num(Number(r.counted))
                      )}
                    </td>
                    <td className={`num strong ${diff === null || diff === 0 ? "" : diff < 0 ? "red-text" : "green-text"}`}>{diff === null ? "—" : diff > 0 ? `+${diff}` : diff}</td>
                    <td>{editable ? <input maxLength={200} value={r.note} onChange={(e) => update(r.skuId, { note: e.target.value })} /> : r.note || <span className="muted">—</span>}</td>
                    {s.status === "COMPLETED" && <td>{r.adjustmentCode ?? <span className="muted">Khớp</span>}</td>}
                    {editable && (
                      <td>
                        <button
                          className="icon"
                          onClick={() => {
                            setRows(rows.filter((x) => x.skuId !== r.skuId));
                            if (c.lines.some((l) => l.skuId === r.skuId)) setRemoved([...removed, r.skuId]);
                          }}
                        >
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="table-foot">
          <span>Tồn hệ thống lấy theo tồn kho hiện tại; khi chốt, phần lệch được ghi thành phiếu điều chỉnh tồn (lý do Kiểm kê định kỳ).</span>
        </div>
      </section>
      {dialog === "close" && (
        <CloseModal
          code={s.code}
          counted={counted.length}
          diffs={diffs.map((r) => `${r.skuCode} ${Number(r.counted) - r.systemQty > 0 ? "+" : ""}${Number(r.counted) - r.systemQty}`)}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            if (!(await save())) return setDialog(null);
            const ok = await run(async () => count.setData(await api.post<StockCount>(`${COUNTS}/${s.countId}/complete`)), "Đã chốt kiểm kê và điều chỉnh tồn kho.");
            setDialog(null);
            if (ok) await total.reload();
          }}
          busy={busy}
        />
      )}
      {dialog === "cancel" && (
        <Modal
          title={`Hủy ${s.code}?`}
          onClose={() => setDialog(null)}
          footer={
            <>
              <button onClick={() => setDialog(null)}>Đóng</button>
              <button
                className="danger-solid"
                disabled={busy}
                onClick={async () => {
                  const ok = await run(() => api.post(`${COUNTS}/${s.countId}/cancel`));
                  if (ok) navigate("/app/stock-counts");
                }}
              >
                Hủy phiếu
              </button>
            </>
          }
        >
          <p style={{ marginTop: 0 }}>Số đếm của phiếu sẽ bị bỏ, tồn kho không thay đổi.</p>
        </Modal>
      )}
    </div>
  );
}

/** Screen 68 · Chốt kiểm kê. */
function CloseModal({ code, counted, diffs, onClose, onConfirm, busy }: { code: string; counted: number; diffs: string[]; onClose: () => void; onConfirm: () => void; busy: boolean }) {
  return (
    <Modal
      title={`Chốt ${code}?`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" disabled={busy} onClick={onConfirm}>
            Chốt và điều chỉnh
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        {num(counted)} SKU đã đếm · {num(diffs.length)} SKU lệch{diffs.length > 0 && `: ${diffs.slice(0, 5).join(", ")}${diffs.length > 5 ? ", …" : ""}`}
      </p>
      <div className="alert warn" style={{ marginBottom: 0 }}>
        Sau khi chốt không sửa được số đếm.
      </div>
    </Modal>
  );
}
