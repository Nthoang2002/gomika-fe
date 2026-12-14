import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Adjustment, AdjustmentReason, Movement, Page, Sku, SkuStock, StockPage as StockPageData, WarehouseDetail } from "../types";
import {
  ADJUSTMENT_REASONS,
  downloadCsv,
  initials,
  Segmented,
  StatCard,
  Alert,
  Badge,
  BASE,
  blank,
  dateTime,
  Empty,
  METRIC_LABELS,
  Modal,
  money,
  MOVEMENT_TYPES,
  num,
  PageHead,
  Pager,
  query,
  SkuPicker,
  useAction,
  useLoad,
} from "../ui";

function useWarehouses() {
  return useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
}

/** UC-05.1 Xem tồn kho: one row per standard SKU, all warehouses or one. */
export function StockPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [page, setPage] = useState(0);
  const [adjusting, setAdjusting] = useState(false);
  const warehouses = useWarehouses();
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);
  const get = (key: string) => params.get(key) ?? "";
  const stock = useLoad(
    () =>
      api.get<StockPageData>(
        `${BASE}/inventory/stock${query({
          warehouseId: get("warehouseId"),
          q: get("q"),
          category: get("category"),
          level: get("level"),
          status: get("status"),
          page,
          size: 50,
        })}`,
      ),
    [params.toString(), page],
  );

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setPage(0);
  }

  const totals = stock.data?.totals;
  const costView = can("COST_VIEW");
  const notLocked = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE" && !w.openingLocked);
  const items = stock.data?.items ?? [];
  const warehouseName = (warehouses.data ?? []).find((w) => w.warehouseId === get("warehouseId"))?.name ?? "Tất cả kho";

  function exportCsv() {
    downloadCsv(`ton-kho-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["SKU nội bộ", "Sản phẩm", "Phân loại", "Kho", "Tồn kho", "Đang giữ", "Có thể bán", "Đang hoàn", "Hàng lỗi", "Đã bán 7 ngày"],
      ...items.map((r) => [r.skuCode, r.productName ?? r.name, r.optionValues?.join(" / ") ?? "", warehouseName, r.onHand, r.reserved, r.available, r.returning, r.damaged, r.soldLast7Days]),
    ]);
  }

  return (
    <div>
      <PageHead title="Tồn kho">
        {can("STOCK_ADJUST") && <button onClick={() => setAdjusting(true)}>Điều chỉnh tồn</button>}
        <button onClick={exportCsv} disabled={items.length === 0}>
          Xuất Excel
        </button>
      </PageHead>
      <Segmented
        items={[
          { key: "stock", label: "Tồn theo SKU" },
          { key: "adjustments", label: "Điều chỉnh tồn" },
          { key: "opening", label: "Khai báo tồn đầu kỳ", count: notLocked.length },
        ]}
        value="stock"
        onChange={(key) => navigate(key === "adjustments" ? "/app/adjustments" : key === "opening" ? "/app/opening-stock" : "/app/stock")}
      />
      {notLocked.length > 0 && (
        <div className="alert warn">
          {notLocked.map((w) => w.name).join(", ")} chưa chốt tồn đầu kỳ.{" "}
          {can("OPENING_STOCK_DECLARE") && <Link to={`/app/warehouses/${notLocked[0].warehouseId}/opening-stock`}>Khai báo ngay</Link>}
        </div>
      )}
      {stock.error && <div className="alert error">{stock.error}</div>}
      {totals && (
        <div className="stats">
          <StatCard label="Tồn kho" value={num(totals.onHand)} />
          <StatCard label="Đang giữ cho đơn" value={num(totals.reserved)} />
          <StatCard label="Có thể bán" value={num(totals.available)} tone="green" />
          <StatCard label="Hàng đang hoàn" value={num(totals.returning)} tone="red" />
          {costView && <StatCard label="Giá trị tồn" value={money(totals.stockValue)} />}
        </div>
      )}
      <section className="card flush stock-list striped-list">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            filter("q", q.trim());
          }}
        >
          <input className="search" placeholder="SKU, tên sản phẩm" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={get("warehouseId")} onChange={(e) => filter("warehouseId", e.target.value)}>
            <option value="">Tất cả kho</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouseId} value={w.warehouseId}>
                {w.name}
              </option>
            ))}
          </select>
          <select value={get("level")} onChange={(e) => filter("level", e.target.value)}>
            <option value="">Mọi tình trạng</option>
            <option value="IN_STOCK">Còn hàng</option>
            <option value="LOW">Sắp hết</option>
            <option value="OUT_OF_STOCK">Hết hàng</option>
          </select>
          <select value={get("category")} onChange={(e) => filter("category", e.target.value)}>
            <option value="">Mọi danh mục</option>
            {(categories.data ?? []).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select value={get("status")} onChange={(e) => filter("status", e.target.value)}>
            <option value="">Đang bán & ngừng bán</option>
            <option value="ACTIVE">Đang bán</option>
            <option value="INACTIVE">Ngừng bán</option>
          </select>
        </form>
        {stock.data?.items.length === 0 ? (
          <Empty>Không có SKU nào khớp bộ lọc.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="stt">STT</th>
                <th>SKU nội bộ</th>
                <th>Sản phẩm</th>
                <th>Kho</th>
                <th className="num">Tồn kho</th>
                <th className="num">Đang giữ</th>
                <th className="num">Có thể bán</th>
                <th className="num">Đang hoàn</th>
                <th className="num">Hàng lỗi</th>
                <th className="num">Đã bán 7 ngày</th>
                {costView && <th className="num">Giá trị tồn</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((row, index) => (
                <tr key={row.skuId} className={`clickable ${row.status === "INACTIVE" ? "inactive" : ""}`} onClick={() => navigate(`/app/stock/${row.skuId}`)}>
                  <td className="stt">{(stock.data?.page ?? 0) * (stock.data?.size ?? 50) + index + 1}</td>
                  <td className="strong">{row.skuCode}</td>
                  <td>
                    <div className="cell-main">
                      {row.imageUrl ? <img className="thumb" src={row.imageUrl} alt="" /> : <span className="thumb">{initials(row.productName ?? row.name)}</span>}
                      <div>
                        <div>{row.productName ?? row.name}</div>
                        {row.optionValues?.length ? <div className="sub">{row.optionValues.join(" · ")}</div> : null}
                      </div>
                    </div>
                  </td>
                  <td>{warehouseName}</td>
                  <td className="num">{num(row.onHand)}</td>
                  <td className="num">{num(row.reserved)}</td>
                  <td className={`num strong ${!row.declared ? "" : row.level === "OUT_OF_STOCK" ? "red-text" : row.level === "LOW" ? "amber-text" : ""}`}>
                    {num(row.available)}
                    {!row.declared && <div className="hint">Chưa khai báo</div>}
                  </td>
                  <td className="num">{num(row.returning)}</td>
                  <td className="num">{num(row.damaged)}</td>
                  <td className="num">{num(row.soldLast7Days)}</td>
                  {costView && <td className="num">{money(row.stockValue)}</td>}
                  <td className="actions">
                    <Link to={`/app/stock/${row.skuId}`} className="strong" onClick={(e) => e.stopPropagation()}>
                      Thẻ kho
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={stock.data} onPage={setPage} />
      </section>
      {adjusting && (
        <AdjustModal
          warehouses={warehouses.data ?? []}
          onClose={() => setAdjusting(false)}
          onDone={async () => {
            setAdjusting(false);
            await stock.reload();
          }}
        />
      )}
    </div>
  );
}

/** UC-05.1 detail: balances per warehouse and the stock card (thẻ kho). */
export function SkuStockPage() {
  const { skuId } = useParams();
  const { can } = useSession();
  const [warehouseId, setWarehouseId] = useState("");
  const [page, setPage] = useState(0);
  const [adjusting, setAdjusting] = useState(false);
  const warehouses = useWarehouses();
  const detail = useLoad(() => api.get<SkuStock>(`${BASE}/inventory/stock/${skuId}`), [skuId]);
  const card = useLoad(
    () => api.get<Page<Movement>>(`${BASE}/inventory/stock/${skuId}/movements${query({ warehouseId, page, size: 30 })}`),
    [skuId, warehouseId, page],
  );
  const d = detail.data;
  if (detail.error) return <div className="alert error">{detail.error}</div>;
  if (!d) return <div className="muted">Đang tải…</div>;
  const t = d.total;

  return (
    <div>
      <Link className="back" to="/app/stock">
        ← Tồn kho
      </Link>
      <PageHead
        title={t.productName ?? t.name}
        sub={
          <>
            <span className="mono">{t.skuCode}</span>
            {t.optionValues?.length ? ` · ${t.optionValues.join(" / ")}` : ""} · {t.kind === "BUNDLE" ? "SKU gói" : "SKU thường"}
          </>
        }
      >
        {t.productId && <Link to={`/app/products/${t.productId}`}>Xem sản phẩm</Link>}
        {can("STOCK_ADJUST") && t.kind === "STANDARD" && (
          <button className="primary" onClick={() => setAdjusting(true)}>
            Điều chỉnh tồn
          </button>
        )}
      </PageHead>
      <div className="stats">
        <div className="stat">
          <div className="label">Tồn kho</div>
          <div className="value">{num(t.onHand)}</div>
        </div>
        <div className="stat">
          <div className="label">Đang giữ</div>
          <div className="value">{num(t.reserved)}</div>
        </div>
        <div className="stat">
          <div className="label">Có thể bán</div>
          <div className="value green-text">{num(t.available)}</div>
        </div>
        <div className="stat">
          <div className="label">Đang hoàn · Lỗi</div>
          <div className="value">
            {num(t.returning)} · {num(t.damaged)}
          </div>
        </div>
        {can("COST_VIEW") && (
          <div className="stat">
            <div className="label">Giá vốn · Giá trị tồn</div>
            <div className="value small">
              {money(t.unitCost)} · {money(t.stockValue)}
            </div>
          </div>
        )}
      </div>
      <div className="two-col">
        <section className="card flush">
          <div className="card-head" style={{ padding: "16px 16px 0" }}>
            <h2>Theo kho</h2>
          </div>
          <table>
            <thead>
              <tr>
                <th>Kho</th>
                <th className="num">Tồn</th>
                <th className="num">Giữ</th>
                <th className="num">Có thể bán</th>
                <th className="num">Hoàn</th>
                <th className="num">Lỗi</th>
              </tr>
            </thead>
            <tbody>
              {d.warehouses.map((w) => (
                <tr key={w.warehouseId}>
                  <td>
                    {w.warehouseName}
                    {!w.declared && <Badge>Chưa khai báo</Badge>}
                  </td>
                  <td className="num">{num(w.onHand)}</td>
                  <td className="num">{num(w.reserved)}</td>
                  <td className="num strong">{num(w.available)}</td>
                  <td className="num">{num(w.returning)}</td>
                  <td className="num">{num(w.damaged)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        {d.components.length > 0 && (
          <section className="card flush">
            <div className="card-head" style={{ padding: "16px 16px 0" }}>
              <h2>Thành phần gói</h2>
            </div>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="num">SL/gói</th>
                  <th className="num">Có thể bán</th>
                </tr>
              </thead>
              <tbody>
                {d.components.map((c) => (
                  <tr key={c.skuId}>
                    <td>
                      <Link to={`/app/stock/${c.skuId}`} className="mono">
                        {c.skuCode}
                      </Link>{" "}
                      {c.name}
                    </td>
                    <td className="num">{c.quantity}</td>
                    <td className="num">{num(c.available)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
      {t.kind === "STANDARD" && (
        <section className="card flush">
          <div className="toolbar">
            <h2 style={{ margin: 0 }} className="grow">
              Thẻ kho
            </h2>
            <select value={warehouseId} onChange={(e) => (setWarehouseId(e.target.value), setPage(0))}>
              <option value="">Tất cả kho</option>
              {(warehouses.data ?? []).map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
          {card.data?.items.length === 0 ? (
            <Empty>Chưa có biến động.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Thời điểm</th>
                  <th>Loại</th>
                  <th>Chứng từ</th>
                  <th>Kho</th>
                  <th>Chỉ số</th>
                  <th className="num">Thay đổi</th>
                  <th className="num">Sau thay đổi</th>
                  <th>Người thực hiện</th>
                </tr>
              </thead>
              <tbody>
                {(card.data?.items ?? []).map((m) => (
                  <tr key={m.movementId}>
                    <td>{dateTime(m.occurredAt)}</td>
                    <td>
                      {MOVEMENT_TYPES[m.type] ?? m.type}
                      {m.note && <div className="hint">{m.note}</div>}
                    </td>
                    <td className="mono">
                      {m.referenceType === "ORDER" && m.referenceId ? (
                        <Link to={`/app/orders/${m.referenceId}`}>{m.referenceCode}</Link>
                      ) : m.referenceType === "PURCHASE_RECEIPT" && m.referenceId ? (
                        <Link to={`/app/purchase-receipts/${m.referenceId}`}>{m.referenceCode}</Link>
                      ) : (
                        m.referenceCode ?? "—"
                      )}
                    </td>
                    <td>{m.warehouseName}</td>
                    <td>{METRIC_LABELS[m.metric]}</td>
                    <td className={`num strong ${m.quantity > 0 ? "green-text" : "red-text"}`}>
                      {m.quantity > 0 ? "+" : ""}
                      {num(m.quantity)}
                    </td>
                    <td className="num">{num(m.balanceAfter)}</td>
                    <td>{m.actorName ?? <span className="muted">Hệ thống</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pager page={card.data} onPage={setPage} />
        </section>
      )}
      {adjusting && (
        <AdjustModal
          warehouses={warehouses.data ?? []}
          sku={{ skuId: t.skuId, skuCode: t.skuCode, name: t.name }}
          onClose={() => setAdjusting(false)}
          onDone={async () => {
            setAdjusting(false);
            await Promise.all([detail.reload(), card.reload()]);
          }}
        />
      )}
    </div>
  );
}

/** UC-05.9 Điều chỉnh tồn: a counted quantity or a signed change, with a reason. */
export function AdjustModal({
  warehouses,
  sku: initialSku,
  onClose,
  onDone,
}: {
  warehouses: WarehouseDetail[];
  sku?: { skuId: string; skuCode: string; name: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const counting = warehouses.filter((w) => w.status === "ACTIVE" && w.openingLocked);
  const [sku, setSku] = useState(initialSku ?? null);
  const [form, setForm] = useState({
    warehouseId: counting[0]?.warehouseId ?? "",
    mode: "ACTUAL" as "ACTUAL" | "DELTA",
    quantity: "",
    reason: "RECOUNT" as AdjustmentReason,
    note: "",
  });
  const { message, busy, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sku) return;
    const ok = await run(() =>
      api.post(`${BASE}/inventory/adjustments`, {
        warehouseId: form.warehouseId,
        skuId: sku.skuId,
        mode: form.mode,
        quantity: Number(form.quantity),
        reason: form.reason,
        note: blank(form.note),
      }),
    );
    if (ok) onDone();
  }

  return (
    <Modal
      title="Điều chỉnh tồn"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="adjust-form" disabled={busy || !sku || !form.warehouseId}>
            Lưu phiếu điều chỉnh
          </button>
        </>
      }
    >
      <form id="adjust-form" onSubmit={submit}>
        <Alert message={message} />
        {counting.length === 0 && <div className="alert warn">Chưa có kho nào chốt tồn đầu kỳ, nên chưa điều chỉnh được.</div>}
        <label>
          Kho
          <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
            {counting.map((w) => (
              <option key={w.warehouseId} value={w.warehouseId}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          SKU
          {sku ? (
            <span className="row">
              <span className="mono">{sku.skuCode}</span> {sku.name}
              {!initialSku && (
                <button type="button" className="link" onClick={() => setSku(null)}>
                  Đổi
                </button>
              )}
            </span>
          ) : (
            <SkuPicker kind="STANDARD" onPick={(s: Sku) => setSku({ skuId: s.skuId, skuCode: s.skuCode, name: s.name })} />
          )}
        </label>
        <div className="form-grid">
          <label>
            Cách nhập
            <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as "ACTUAL" | "DELTA" })}>
              <option value="ACTUAL">Số lượng thực tế</option>
              <option value="DELTA">Tăng / giảm</option>
            </select>
          </label>
          <label>
            {form.mode === "ACTUAL" ? "Số lượng đếm được" : "Số lượng (âm để giảm)"}
            <input
              required
              inputMode="numeric"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value.replace(form.mode === "DELTA" ? /[^\d-]/g : /\D/g, "") })}
            />
          </label>
        </div>
        <label>
          Lý do
          <select value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value as AdjustmentReason })}>
            {Object.entries(ADJUSTMENT_REASONS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ghi chú {form.reason === "OTHER" && <span className="req">*</span>}
          <textarea rows={2} value={form.note} maxLength={500} required={form.reason === "OTHER"} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </label>
        <p className="hint">Phiếu điều chỉnh không sửa được; nhầm thì tạo phiếu ngược lại.</p>
      </form>
    </Modal>
  );
}

/** List of adjustment vouchers (DC-…). */
export function AdjustmentsPage() {
  const { can } = useSession();
  const [warehouseId, setWarehouseId] = useState("");
  const [page, setPage] = useState(0);
  const [adjusting, setAdjusting] = useState(false);
  const warehouses = useWarehouses();
  const list = useLoad(() => api.get<Page<Adjustment>>(`${BASE}/inventory/adjustments${query({ warehouseId, page, size: 50 })}`), [warehouseId, page]);
  return (
    <div>
      <PageHead title="Điều chỉnh tồn" sub="Phiếu điều chỉnh khi kiểm đếm, hàng hỏng, mất, tặng mẫu…">
        {can("STOCK_ADJUST") && (
          <button className="primary" onClick={() => setAdjusting(true)}>
            + Tạo phiếu điều chỉnh
          </button>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush">
        <div className="toolbar">
          <select value={warehouseId} onChange={(e) => (setWarehouseId(e.target.value), setPage(0))}>
            <option value="">Tất cả kho</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouseId} value={w.warehouseId}>
                {w.name}
              </option>
            ))}
          </select>
        </div>
        {list.data?.items.length === 0 ? (
          <Empty>Chưa có phiếu điều chỉnh.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Thời điểm</th>
                <th>Kho</th>
                <th>SKU</th>
                <th className="num">Trước</th>
                <th className="num">Thay đổi</th>
                <th className="num">Sau</th>
                <th>Lý do</th>
                <th>Người tạo</th>
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((a) => (
                <tr key={a.adjustmentId}>
                  <td className="mono">{a.code}</td>
                  <td>{dateTime(a.createdAt)}</td>
                  <td>{a.warehouseName}</td>
                  <td>
                    <Link to={`/app/stock/${a.skuId}`} className="mono">
                      {a.skuCode}
                    </Link>
                    <div className="sub muted small">{a.skuName}</div>
                  </td>
                  <td className="num">{num(a.quantityBefore)}</td>
                  <td className={`num strong ${a.quantity > 0 ? "green-text" : "red-text"}`}>
                    {a.quantity > 0 ? "+" : ""}
                    {num(a.quantity)}
                  </td>
                  <td className="num">{num(a.quantityAfter)}</td>
                  <td>
                    {ADJUSTMENT_REASONS[a.reason]}
                    {a.note && <div className="hint">{a.note}</div>}
                  </td>
                  <td>{a.createdByName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={list.data} onPage={setPage} />
      </section>
      {adjusting && (
        <AdjustModal
          warehouses={warehouses.data ?? []}
          onClose={() => setAdjusting(false)}
          onDone={async () => {
            setAdjusting(false);
            await list.reload();
          }}
        />
      )}
    </div>
  );
}
