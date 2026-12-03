import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { errorMessage, useSession } from "../session";
import type { CatalogStatus, Cost, PriceChange, Product, Sku } from "../types";
import { Alert, Badge, BASE, blank, date, dateTime, Modal, money, PageHead, StatusPill, useAction, useLoad } from "../ui";
import { ProductForm } from "./ProductForm";
import emptyImage from "../assets/figma/product-image-empty.svg";

const COST_SOURCE: Record<Cost["source"], string> = {
  MANUAL: "Nhập tay",
  OPENING_STOCK: "Tồn đầu kỳ",
  PURCHASE: "Phiếu nhập (bình quân)",
};

/** Screen 33 · Chi tiết sản phẩm with variants, cost (34) and stop selling (35). */
export function ProductDetailPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { can } = useSession();
  const canManage = can("PRODUCT_MANAGE");
  const product = useLoad(() => api.get<Product>(`${BASE}/products/${productId}`), [productId]);
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);
  const { message, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [statusTarget, setStatusTarget] = useState<{ sku: Sku | null; status: CatalogStatus } | null>(null);
  const [editSku, setEditSku] = useState<Sku | null>(null);
  const [costSku, setCostSku] = useState<Sku | null>(null);

  const p = product.data;
  if (product.error) return <div className="alert error">{product.error}</div>;
  if (!p) return <div className="muted">Đang tải…</div>;

  async function remove(sku: Sku) {
    if (!window.confirm(`Xóa SKU ${sku.skuCode}? Chỉ xóa được SKU chưa phát sinh đơn, tồn kho hay giá vốn.`)) return;
    if (await run(() => api.del(`${BASE}/skus/${sku.skuId}`), `Đã xóa SKU ${sku.skuCode}.`)) await product.reload();
  }

  return (
    <div className="product-detail">
      <PageHead
        title={p.name}
        sub={
          <>
            <span>{p.code}</span> <StatusPill status={p.status} />
          </>
        }
      >
        <button onClick={() => navigate("/app/products")}>← Quay lại</button>
        {canManage && (
          <>
            {p.status === "ACTIVE" ? (
              <button className="danger" onClick={() => setStatusTarget({ sku: null, status: "INACTIVE" })}>
                Ngừng bán
              </button>
            ) : (
              <button className="primary" onClick={() => setStatusTarget({ sku: null, status: "ACTIVE" })}>
                Bán lại
              </button>
            )}
            <button className="primary" onClick={() => setEditing(true)}>Chỉnh sửa</button>
          </>
        )}
      </PageHead>
      <Alert message={message} />
      <div className="product-detail-summary">
        <section className="card product-gallery" aria-label="Ảnh sản phẩm">
          <div className="product-gallery-rail" aria-hidden="true">
            {[0, 1, 2].map((slot) => <span key={slot}>{slot === 0 && p.imageUrl && <img src={p.imageUrl} alt="" />}</span>)}
          </div>
          <div className="product-gallery-preview">
            {p.imageUrl ? <img src={p.imageUrl} alt={p.name} /> : <><img src={emptyImage} alt="" /><span>Chưa có ảnh sản phẩm</span></>}
          </div>
        </section>
        <section className="card product-info">
          <h2>Thông tin sản phẩm</h2>
          <dl className="kv">
            <dt>Mã sản phẩm</dt><dd>{p.code}</dd>
            <dt>Danh mục</dt><dd>{p.category ?? "—"}</dd>
            <dt>Thương hiệu</dt><dd>{p.brand ?? "—"}</dd>
            <dt>Đơn vị tính</dt><dd>{p.unit ?? "—"}</dd>
            <dt>Mô tả</dt><dd className="product-description">{p.description || "—"}</dd>
            <dt>Số mẫu mã</dt><dd>{p.variants.length} SKU</dd>
            <dt>Thuộc tính</dt><dd>{p.optionNames?.length ? p.optionNames.join(", ") : "—"}</dd>
            <dt>Ngày tạo</dt><dd>{dateTime(p.createdAt)}</dd>
            <dt>Cập nhật</dt><dd>{dateTime(p.updatedAt)}</dd>
          </dl>
        </section>
      </div>
      <div className="product-variant-label">SKU / Mẫu mã <Badge>{p.variants.length}</Badge></div>
      <section className="card flush striped-list product-variants">
        <table>
          <thead>
            <tr>
              <th className="stt">STT</th>
              <th>Mẫu mã</th>
              <th>SKU nội bộ</th>
              <th className="num">Giá bán</th>
              {can("COST_VIEW") && <th className="num">Giá vốn</th>}
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {p.variants.map((sku, index) => (
              <tr key={sku.skuId} className={sku.status === "INACTIVE" ? "inactive" : ""}>
                <td className="stt">{index + 1}</td>
                <td className="strong">{sku.optionValues?.length ? sku.optionValues.join(" / ") : "Mặc định"}</td>
                <td>
                  {sku.skuCode}
                  {sku.codeLocked && (
                    <span className="muted" title="Đã khóa mã vì có phát sinh tồn kho">
                      {" "}
                      🔒
                    </span>
                  )}
                  {sku.barcode && <div className="muted small">{sku.barcode}</div>}
                </td>
                <td className="num">{money(sku.salePrice)}</td>
                {can("COST_VIEW") && (
                  <td className="num">{sku.currentCost === null ? <Badge tone="amber">Chưa có</Badge> : money(sku.currentCost)}</td>
                )}
                <td>
                  <StatusPill status={sku.status} />
                </td>
                <td className="actions">
                  {can("STOCK_VIEW") && (
                    <button className="link" onClick={() => navigate(`/app/stock/${sku.skuId}`)}>
                      Tồn kho
                    </button>
                  )}
                  {(can("COST_VIEW") || can("COST_UPDATE")) && (
                    <button className="link" onClick={() => setCostSku(sku)}>
                      Giá vốn
                    </button>
                  )}
                  {canManage && (
                    <>
                      <button className="link" onClick={() => setEditSku(sku)}>
                        Sửa
                      </button>
                      <button
                        className={`link ${sku.status === "ACTIVE" ? "danger" : ""}`}
                        onClick={() => setStatusTarget({ sku, status: sku.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" })}
                      >
                        {sku.status === "ACTIVE" ? "Ngừng" : "Bán lại"}
                      </button>
                      {!sku.codeLocked && p.variants.length > 1 && (
                        <button className="link danger" onClick={() => void remove(sku)}>
                          Xóa
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="table-foot">{p.variants.length} SKU</div>
      </section>

      {editing && (
        <ProductForm
          product={p}
          categories={categories.data ?? []}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            product.setData(saved);
            setEditing(false);
          }}
        />
      )}
      {statusTarget && (
        <StatusModal
          product={p}
          sku={statusTarget.sku}
          status={statusTarget.status}
          onClose={() => setStatusTarget(null)}
          onDone={async () => {
            setStatusTarget(null);
            await product.reload();
          }}
        />
      )}
      {editSku && (
        <SkuEditModal
          sku={editSku}
          onClose={() => setEditSku(null)}
          onDone={async () => {
            setEditSku(null);
            await product.reload();
          }}
        />
      )}
      {costSku && <CostModal sku={costSku} onClose={() => setCostSku(null)} onChanged={() => void product.reload()} />}
    </div>
  );
}

function StatusModal({
  product,
  sku,
  status,
  onClose,
  onDone,
}: {
  product: Product;
  sku: Sku | null;
  status: CatalogStatus;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [bundleWarning, setBundleWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stopping = status === "INACTIVE";
  const target = sku ? `SKU ${sku.skuCode}` : `sản phẩm ${product.name}`;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const body = { status, reason: blank(reason), confirmBundleImpact: bundleWarning !== null };
      if (sku) await api.put(`${BASE}/skus/${sku.skuId}/status`, body);
      else await api.put(`${BASE}/products/${product.productId}/status`, body);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === "SKU_USED_IN_ACTIVE_BUNDLE") setBundleWarning(e.message);
      else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={stopping ? `Ngừng bán ${target}?` : `Bán lại ${target}?`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className={stopping ? "danger-solid" : "primary"} disabled={busy} onClick={() => void submit()}>
            {stopping ? (bundleWarning ? "Vẫn ngừng bán" : "Ngừng bán") : "Bán lại"}
          </button>
        </>
      }
    >
      {error && <div className="alert error">{error}</div>}
      {stopping ? (
        <>
          <p className="muted">
            Sản phẩm ngừng bán không chọn được khi tạo đơn mới. Đơn cũ, tồn kho và lịch sử vẫn giữ nguyên.
            {!sku && " Mọi biến thể của sản phẩm cũng ngừng bán."}
          </p>
          {bundleWarning && <div className="alert warn">{bundleWarning} Bấm "Vẫn ngừng bán" để xác nhận.</div>}
          <label>
            Lý do
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="VD: Hết mùa, ngừng nhập" />
          </label>
        </>
      ) : (
        <p className="muted">Sản phẩm sẽ chọn được khi tạo đơn trở lại.</p>
      )}
    </Modal>
  );
}

function SkuEditModal({ sku, onClose, onDone }: { sku: Sku; onClose: () => void; onDone: () => void }) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    skuCode: sku.skuCode,
    name: sku.name,
    barcode: sku.barcode ?? "",
    salePrice: String(sku.salePrice),
    weightGrams: sku.weightGrams === null ? "" : String(sku.weightGrams),
  });
  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await run(() =>
      api.put(`${BASE}/skus/${sku.skuId}`, {
        skuCode: form.skuCode.trim(),
        name: blank(form.name),
        barcode: blank(form.barcode),
        salePrice: Number(form.salePrice || 0),
        weightGrams: form.weightGrams === "" ? null : Number(form.weightGrams),
        imageUrl: sku.imageUrl,
      }),
    );
    if (ok) onDone();
  }
  return (
    <Modal
      title={`Sửa SKU ${sku.skuCode}`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="sku-form" disabled={busy}>
            Lưu
          </button>
        </>
      }
    >
      <form id="sku-form" onSubmit={submit}>
        <Alert message={message} />
        <label>
          Mã SKU
          <input value={form.skuCode} disabled={sku.codeLocked} onChange={(e) => setForm({ ...form, skuCode: e.target.value })} required />
          {sku.codeLocked && <span className="hint">Mã đã khóa vì SKU đã có phát sinh tồn kho.</span>}
        </label>
        <label>
          Tên hiển thị
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={255} />
        </label>
        <div className="form-grid">
          <label>
            Mã vạch
            <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} maxLength={50} />
          </label>
          <label>
            Cân nặng (g)
            <input inputMode="numeric" value={form.weightGrams} onChange={(e) => setForm({ ...form, weightGrams: e.target.value.replace(/\D/g, "") })} />
          </label>
          <label>
            Giá bán (₫)
            <input inputMode="numeric" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value.replace(/\D/g, "") })} required />
          </label>
        </div>
      </form>
    </Modal>
  );
}

/** Screen 34 · Sửa giá vốn: history of costs and a manual cost from a chosen day. */
function CostModal({ sku, onClose, onChanged }: { sku: Sku; onClose: () => void; onChanged: () => void }) {
  const { can } = useSession();
  const costs = useLoad(() => (can("COST_VIEW") ? api.get<Cost[]>(`${BASE}/skus/${sku.skuId}/costs`) : Promise.resolve([] as Cost[])), [sku.skuId]);
  const prices = useLoad(() => api.get<PriceChange[]>(`${BASE}/skus/${sku.skuId}/price-history`), [sku.skuId]);
  const { message, setMessage } = useAction();
  const [form, setForm] = useState({ unitCost: "", effectiveDate: "", note: "" });
  const [overwrite, setOverwrite] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    try {
      await api.post<Cost[]>(`${BASE}/skus/${sku.skuId}/costs`, {
        unitCost: Number(form.unitCost),
        effectiveDate: form.effectiveDate || null,
        note: blank(form.note),
        overwrite,
      });
      setForm({ unitCost: "", effectiveDate: "", note: "" });
      setOverwrite(false);
      setMessage({ kind: "info", text: "Đã lưu giá vốn." });
      await costs.reload();
      onChanged();
    } catch (e) {
      if (e instanceof ApiError && e.code === "COST_ALREADY_EXISTS_FOR_DATE") {
        setOverwrite(true);
        setMessage({ kind: "error", text: `${e.message} Bấm "Ghi đè" để thay giá vốn của ngày đó.` });
      } else {
        setMessage({ kind: "error", text: errorMessage(e) });
      }
    }
  }

  return (
    <Modal title={`Giá vốn · ${sku.skuCode}`} onClose={onClose} wide>
      <Alert message={message} />
      {can("COST_UPDATE") && sku.kind === "STANDARD" && (
        <form className="row" onSubmit={submit} style={{ alignItems: "flex-end", marginBottom: 16 }}>
          <label style={{ marginBottom: 0 }}>
            Giá vốn (₫)
            <input inputMode="numeric" required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value.replace(/\D/g, "") })} />
          </label>
          <label style={{ marginBottom: 0 }}>
            Áp dụng từ ngày
            <input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} />
          </label>
          <label style={{ marginBottom: 0 }} className="grow">
            Ghi chú
            <input value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <button className="primary">
            {overwrite ? "Ghi đè" : "Lưu giá vốn"}
          </button>
        </form>
      )}
      <p className="hint">Phiếu nhập hàng tự cập nhật giá vốn theo bình quân gia quyền. Đơn đã tạo giữ giá vốn lúc tạo đơn.</p>
      <div className="two-col">
        <div>
          <h3>Lịch sử giá vốn</h3>
          {!can("COST_VIEW") ? (
            <p className="muted">Bạn không có quyền xem giá vốn.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Từ ngày</th>
                  <th className="num">Giá vốn</th>
                  <th>Nguồn</th>
                </tr>
              </thead>
              <tbody>
                {(costs.data ?? []).map((c) => (
                  <tr key={c.costId}>
                    <td>
                      {date(c.effectiveFrom)}
                      {c.note && <div className="hint">{c.note}</div>}
                    </td>
                    <td className="num">{money(c.unitCost)}</td>
                    <td>{COST_SOURCE[c.source]}</td>
                  </tr>
                ))}
                {costs.data?.length === 0 && (
                  <tr>
                    <td colSpan={3} className="muted">
                      Chưa có giá vốn.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
        <div>
          <h3>Lịch sử giá bán</h3>
          <table>
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th className="num">Giá cũ</th>
                <th className="num">Giá mới</th>
              </tr>
            </thead>
            <tbody>
              {(prices.data ?? []).map((change, index) => (
                <tr key={index}>
                  <td>{dateTime(change.changedAt)}</td>
                  <td className="num">{money(change.oldPrice)}</td>
                  <td className="num">{money(change.newPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
