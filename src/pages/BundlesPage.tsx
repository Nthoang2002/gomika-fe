import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Bundle, BundleDetail, BundleSummary, SkuStock } from "../types";
import {
  Alert,
  Badge,
  BASE,
  blank,
  date,
  Empty,
  Modal,
  money,
  num,
  OrderStatusBadge,
  PageHead,
  Segmented,
  shortDateTime,
  SkuPicker,
  StatCard,
  useAction,
  useLoad,
  query,
} from "../ui";

const OVERVIEW = `${BASE}/inventory/bundles`;

/** Screen 44: SKU gói with components, current version, cost and what can be sold. */
export function BundlesPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Bundle | "new" | null>(null);
  const { message, run } = useAction();
  const list = useLoad(() => api.get<BundleSummary[]>(`${OVERVIEW}${query({ q: search })}`), [search]);

  async function edit(b: BundleSummary) {
    await run(async () => setEditing(await api.get<Bundle>(`${BASE}/bundles/${b.skuId}`)));
  }

  return (
    <div>
      <PageHead title="SKU gói" sub="Gói nhiều SKU thường bán chung; có thể bán của gói tính từ tồn thành phần.">
        {can("SKU_MAPPING_MANAGE") && (
          <button className="primary" onClick={() => setEditing("new")}>
            + Thêm SKU gói
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush striped-list">
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
          }}
        >
          <input className="search" placeholder="Mã hoặc tên SKU gói, SKU thành phần" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.length === 0 ? (
          <Empty>Chưa có SKU gói.</Empty>
        ) : (
          <table className="bundle-table">
            <thead>
              <tr>
                <th className="num">STT</th>
                <th>SKU gói</th>
                <th>Tên gói</th>
                <th>Thành phần · định mức</th>
                <th>Phiên bản</th>
                <th className="num">Giá bán tham khảo</th>
                <th className="num">Giá vốn gói</th>
                <th className="num">Có thể bán</th>
                <th>Ghép kênh</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data ?? []).map((b, i) => (
                <tr key={b.skuId} className={`clickable ${b.status === "INACTIVE" ? "inactive" : ""}`} onClick={() => navigate(`/app/bundles/${b.skuId}`)}>
                  <td className="num muted">{i + 1}</td>
                  <td>
                    <span className="mono green-text strong">{b.skuCode}</span>
                    {b.status === "INACTIVE" && (
                      <div>
                        <Badge tone="gray">Ngừng bán</Badge>
                      </div>
                    )}
                  </td>
                  <td className="strong">{b.name}</td>
                  <td>
                    {b.components.map((c) => (
                      <div key={c.skuId} className="bundle-part">
                        <span className="mono">{c.skuCode}</span> × {c.quantity}
                        <div className={`sub ${c.skuCode === b.limitingSkuCode ? "red-text" : ""}`}>
                          {c.skuCode} còn {num(c.available)}
                        </div>
                      </div>
                    ))}
                  </td>
                  <td>
                    <Badge tone="blue">v{b.versionNo}</Badge>
                    <div className="sub">{date(b.versionAt)}</div>
                  </td>
                  <td className="num">{money(b.salePrice)}</td>
                  <td className="num">{b.cost == null ? <span className="muted">Chưa có</span> : money(b.cost)}</td>
                  <td className={`num strong ${b.available > 0 ? "green-text" : "red-text"}`}>{num(b.available)}</td>
                  <td>{b.channelMappings > 0 ? `${b.channelMappings} SKU kênh` : <span className="muted">Chưa ghép</span>}</td>
                  <td className="actions" onClick={(e) => e.stopPropagation()}>
                    {can("SKU_MAPPING_MANAGE") && (
                      <button className="link" onClick={() => void edit(b)}>
                        Sửa thành phần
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
        <BundleForm
          bundle={editing === "new" ? null : editing}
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

type Tab = "parts" | "warehouses" | "versions" | "channels" | "orders";

/** Screen 46: one bundle with its components and stock, per warehouse, versions and orders. */
export function BundleDetailPage() {
  const { bundleId = "" } = useParams();
  const { can } = useSession();
  const [tab, setTab] = useState<Tab>("parts");
  const [editing, setEditing] = useState<Bundle | null>(null);
  const { message, run } = useAction();
  const detail = useLoad(() => api.get<BundleDetail>(`${OVERVIEW}/${bundleId}`), [bundleId]);
  const d = detail.data;
  const b = d?.summary;

  async function edit() {
    await run(async () => setEditing(await api.get<Bundle>(`${BASE}/bundles/${bundleId}`)));
  }

  async function toggle() {
    if (!b) return;
    const status = b.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (await run(() => api.put(`${BASE}/skus/${b.skuId}/status`, { status }), status === "ACTIVE" ? "Đã bán lại SKU gói." : "Đã ngừng bán SKU gói."))
      await detail.reload();
  }

  if (detail.error) return <div className="alert error">{detail.error}</div>;
  if (!d || !b) return <div className="muted">Đang tải…</div>;
  const limiting = b.components.find((c) => c.skuCode === b.limitingSkuCode);

  return (
    <div>
      <PageHead
        title={b.name}
        sub={
          <>
            <span className="mono green-text">{b.skuCode}</span> · phiên bản v{b.versionNo} từ {date(b.versionAt)}
            {b.status === "INACTIVE" && (
              <>
                {" "}
                · <Badge tone="gray">Ngừng bán</Badge>
              </>
            )}
          </>
        }
      >
        {can("PRODUCT_MANAGE") && (
          <button className={b.status === "ACTIVE" ? "" : "primary"} onClick={() => void toggle()}>
            {b.status === "ACTIVE" ? "Ngừng bán" : "Bán lại"}
          </button>
        )}
        {can("SKU_MAPPING_MANAGE") && (
          <button className="primary" onClick={() => void edit()}>
            Sửa thành phần
          </button>
        )}
      </PageHead>
      <Alert message={message} />
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "parts", label: "Thành phần & tồn" },
          { key: "warehouses", label: "Theo kho" },
          { key: "versions", label: "Phiên bản", count: d.versions.length },
          { key: "channels", label: "SKU kênh đã ghép", count: b.channelMappings },
          { key: "orders", label: "Đơn có gói", count: b.orderCount },
        ]}
      />
      <div className="stats" style={{ marginTop: 16 }}>
        <StatCard label="Có thể bán" value={num(b.available)} tone={b.available > 0 ? "green" : "red"} />
        <StatCard label="Giới hạn bởi" value={limiting ? <span className="mono">{limiting.skuCode}</span> : "—"} />
        <StatCard label="Giá vốn gói" value={b.cost == null ? "Chưa có" : money(b.cost)} />
        <StatCard label="Giá bán tham khảo" value={money(b.salePrice)} />
      </div>

      <section className="card flush striped-list">
        {tab === "parts" && (
          <table>
            <thead>
              <tr>
                <th className="num">STT</th>
                <th>SKU thành phần</th>
                <th>Sản phẩm</th>
                <th className="num">Định mức / gói</th>
                <th className="num">Tồn kho</th>
                <th className="num">Đang giữ</th>
                <th className="num">Có thể bán</th>
                <th className="num">Đủ cho (gói)</th>
                <th className="num">Giá vốn</th>
              </tr>
            </thead>
            <tbody>
              {b.components.map((c, i) => {
                const isLimit = c.skuCode === b.limitingSkuCode;
                return (
                  <tr key={c.skuId}>
                    <td className="num muted">{i + 1}</td>
                    <td className="mono strong">{c.skuCode}</td>
                    <td>
                      {c.productName ?? c.name}
                      {c.optionValues.length > 0 && <div className="sub">{c.optionValues.join(" · ")}</div>}
                    </td>
                    <td className="num">×{c.quantity}</td>
                    <td className="num">{num(c.onHand)}</td>
                    <td className="num">{num(c.reserved)}</td>
                    <td className="num">{num(c.available)}</td>
                    <td className={`num strong ${isLimit ? "red-text" : ""}`}>
                      {num(c.coverage)}
                      {isLimit && <div className="sub red-text">giới hạn</div>}
                    </td>
                    <td className="num">{c.unitCost == null ? <span className="muted">—</span> : money(c.unitCost)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {tab === "warehouses" && (
          <table>
            <thead>
              <tr>
                <th>Kho</th>
                <th className="num">Có thể bán (gói)</th>
                <th>Giới hạn bởi</th>
              </tr>
            </thead>
            <tbody>
              {d.warehouses.map((w) => (
                <tr key={w.warehouseId}>
                  <td className="strong">{w.warehouseName}</td>
                  <td className={`num strong ${w.available > 0 ? "green-text" : "red-text"}`}>{num(w.available)}</td>
                  <td className="mono">{w.limitingSkuCode ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "versions" && (
          <table>
            <thead>
              <tr>
                <th>Phiên bản</th>
                <th>Thành phần · định mức</th>
                <th>Tạo lúc</th>
                <th>Người tạo</th>
                <th className="num">Dòng đơn dùng</th>
              </tr>
            </thead>
            <tbody>
              {d.versions.map((v) => (
                <tr key={v.versionNo}>
                  <td>
                    <Badge tone={v.versionNo === b.versionNo ? "green" : "gray"}>v{v.versionNo}</Badge>
                    {v.versionNo === b.versionNo && <span className="sub"> hiện hành</span>}
                  </td>
                  <td className="mono">{v.components.join(", ")}</td>
                  <td>{shortDateTime(v.createdAt)}</td>
                  <td>{v.createdByName ?? "—"}</td>
                  <td className="num">{num(v.orderLines)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "channels" && <Empty>Chưa ghép SKU kênh nào với gói này. Ghép kênh sẽ có khi kết nối sàn.</Empty>}
        {tab === "orders" &&
          (d.orders.length === 0 ? (
            <Empty>Chưa có đơn nào có gói này.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Trạng thái</th>
                  <th>Phiên bản</th>
                  <th className="num">SL gói</th>
                  <th className="num">Thành tiền</th>
                  <th>Ngày tạo</th>
                </tr>
              </thead>
              <tbody>
                {d.orders.map((o) => (
                  <tr key={o.orderId + o.versionNo}>
                    <td>
                      <Link className="mono green-text" to={`/app/orders/${o.orderId}`}>
                        {o.code}
                      </Link>
                    </td>
                    <td>
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td>v{o.versionNo}</td>
                    <td className="num">{num(o.quantity)}</td>
                    <td className="num">{money(o.lineTotal)}</td>
                    <td>{shortDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </section>
      {editing && (
        <BundleForm
          bundle={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await detail.reload();
          }}
        />
      )}
    </div>
  );
}

interface ComponentRow {
  key: number;
  skuId: string | null;
  skuCode: string;
  name: string;
  quantity: string;
  available: number | null;
  unitCost: number | null;
}

let rowKey = 0;
const emptyRow = (): ComponentRow => ({ key: ++rowKey, skuId: null, skuCode: "", name: "", quantity: "1", available: null, unitCost: null });

/** Screen 45: "Thêm SKU gói" / "Sửa thành phần". */
function BundleForm({ bundle, onClose, onSaved }: { bundle: Bundle | null; onClose: () => void; onSaved: () => void }) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    skuCode: bundle?.sku.skuCode ?? "",
    name: bundle?.sku.name ?? "",
    salePrice: bundle ? String(bundle.sku.salePrice) : "",
    barcode: bundle?.sku.barcode ?? "",
  });
  const [rows, setRows] = useState<ComponentRow[]>(() =>
    bundle
      ? bundle.components.map((c) => ({ key: ++rowKey, skuId: c.skuId, skuCode: c.skuCode, name: c.name, quantity: String(c.quantity), available: null, unitCost: null }))
      : [emptyRow()],
  );

  useEffect(() => {
    rows.filter((r) => r.skuId && r.available == null).forEach((r) => void loadStock(r.key, r.skuId!));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadStock(key: number, skuId: string) {
    try {
      const stock = await api.get<SkuStock>(`${BASE}/inventory/stock/${skuId}`);
      setRows((all) => all.map((r) => (r.key === key ? { ...r, available: stock.total.available, unitCost: stock.total.unitCost } : r)));
    } catch {
      /* stock is optional context; the form still works without it */
    }
  }

  function patch(key: number, change: Partial<ComponentRow>) {
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  }

  const picked = rows.filter((r) => r.skuId);
  const costKnown = picked.length > 0 && picked.every((r) => r.unitCost != null);
  const cost = picked.reduce((sum, r) => sum + (r.unitCost ?? 0) * Number(r.quantity || 0), 0);
  const stockKnown = picked.length > 0 && picked.every((r) => r.available != null);
  const canSell = stockKnown ? Math.min(...picked.map((r) => Math.floor(Math.max(0, r.available!) / Math.max(1, Number(r.quantity || 1))))) : null;
  const changed =
    bundle != null &&
    (picked.length !== bundle.components.length ||
      picked.some((r) => bundle.components.find((c) => c.skuId === r.skuId)?.quantity !== Number(r.quantity)));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      skuCode: form.skuCode.trim(),
      name: form.name.trim(),
      salePrice: Number(form.salePrice || 0),
      barcode: blank(form.barcode),
      components: picked.map((r) => ({ skuId: r.skuId, quantity: Math.max(1, Number(r.quantity || 1)) })),
    };
    const ok = await run(() => (bundle ? api.put(`${BASE}/bundles/${bundle.sku.skuId}`, body) : api.post(`${BASE}/bundles`, body)));
    if (ok) onSaved();
  }

  return (
    <Modal
      title={bundle ? `Sửa thành phần · ${bundle.sku.skuCode}` : "Thêm SKU gói"}
      onClose={onClose}
      wide
      footer={
        <>
          <div className="modal-summary">
            Số thành phần <b>{picked.length}</b> · Giá vốn gói <b>{costKnown ? money(cost) : "—"}</b> · Có thể bán <b>{canSell == null ? "—" : num(canSell)}</b>
          </div>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="bundle-form" disabled={busy || picked.length === 0}>
            {bundle ? "Lưu thành phần" : "Tạo SKU gói"}
          </button>
        </>
      }
    >
      <form id="bundle-form" onSubmit={submit}>
        <Alert message={message} />
        <div className="form-grid three">
          <label>
            Mã SKU gói *
            <input value={form.skuCode} required placeholder="VD: COMBO-AP003" disabled={bundle?.sku.codeLocked} onChange={(e) => setForm({ ...form, skuCode: e.target.value })} />
          </label>
          <label>
            Tên gói *
            <input value={form.name} required placeholder="VD: Combo 2 áo polo" onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            Giá bán tham khảo (₫)
            <input inputMode="numeric" value={form.salePrice} placeholder="0" onChange={(e) => setForm({ ...form, salePrice: e.target.value.replace(/\D/g, "") })} />
          </label>
        </div>
        <div className="section-head">
          <h3>Thành phần và định mức *</h3>
          <button type="button" className="link" onClick={() => setRows([...rows, emptyRow()])}>
            + Thêm thành phần
          </button>
        </div>
        <div className="bundle-rows">
          {rows.map((r) => (
            <div key={r.key} className="bundle-row">
              <div className="grow">
                {r.skuId ? (
                  <div className="picked">
                    <span className="mono strong">{r.skuCode}</span> <span className="muted">{r.name}</span>
                    <button type="button" className="link" onClick={() => patch(r.key, { skuId: null, skuCode: "", name: "", available: null, unitCost: null })}>
                      Đổi
                    </button>
                  </div>
                ) : (
                  <SkuPicker
                    kind="STANDARD"
                    placeholder="— Chọn SKU —"
                    exclude={picked.map((p) => p.skuId!)}
                    onPick={(sku) => {
                      patch(r.key, { skuId: sku.skuId, skuCode: sku.skuCode, name: sku.name });
                      void loadStock(r.key, sku.skuId);
                    }}
                  />
                )}
              </div>
              <input
                className="qty"
                inputMode="numeric"
                aria-label="Định mức"
                value={r.quantity}
                onChange={(e) => patch(r.key, { quantity: e.target.value.replace(/\D/g, "") })}
              />
              <div className="stock-hint">{r.available == null ? "—" : `còn ${num(r.available)}`}</div>
              <button type="button" className="icon" aria-label="Xóa thành phần" onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.key !== r.key) : [emptyRow()])}>
                ×
              </button>
            </div>
          ))}
        </div>
        {changed && <p className="hint">Đổi thành phần sẽ tạo phiên bản v{bundle!.versionNo + 1}; đơn cũ giữ thành phần của phiên bản lúc đặt.</p>}
      </form>
    </Modal>
  );
}
