import { useState, type FormEvent } from "react";
import { api } from "../api";
import { useSession } from "../session";
import type { Bundle, Page, Sku } from "../types";
import { Alert, BASE, blank, Empty, Modal, money, PageHead, Pager, query, SkuPicker, StatusPill, useAction, useLoad } from "../ui";

/** UC-03.4 SKU gói (combo): sells several standard SKUs together and reserves their stock. */
export function BundlesPage() {
  const { can } = useSession();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Bundle | "new" | null>(null);
  const { message, run } = useAction();
  const list = useLoad(
    () => api.get<Page<Sku>>(`${BASE}/skus${query({ kind: "BUNDLE", q: search, page, size: 30 })}`),
    [search, page],
  );

  async function open(sku: Sku) {
    await run(async () => setEditing(await api.get<Bundle>(`${BASE}/bundles/${sku.skuId}`)));
  }

  async function toggle(sku: Sku) {
    const status = sku.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (await run(() => api.put(`${BASE}/skus/${sku.skuId}/status`, { status }), status === "ACTIVE" ? "Đã bán lại SKU gói." : "Đã ngừng bán SKU gói."))
      await list.reload();
  }

  return (
    <div>
      <PageHead title="SKU gói" sub="Gói nhiều SKU thường bán chung một giá; tồn của gói tính từ thành phần.">
        {can("SKU_MAPPING_MANAGE") && (
          <button className="primary" onClick={() => setEditing("new")}>
            + Tạo SKU gói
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
            setPage(0);
          }}
        >
          <input className="search" placeholder="Tìm mã hoặc tên gói" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {list.data?.items.length === 0 ? (
          <Empty>Chưa có SKU gói.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Mã gói</th>
                <th>Tên gói</th>
                <th className="num">Giá bán</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((sku) => (
                <tr key={sku.skuId} className={sku.status === "INACTIVE" ? "inactive" : ""}>
                  <td className="mono">{sku.skuCode}</td>
                  <td className="strong">{sku.name}</td>
                  <td className="num">{money(sku.salePrice)}</td>
                  <td>
                    <StatusPill status={sku.status} />
                  </td>
                  <td className="actions">
                    <button className="link" onClick={() => void open(sku)}>
                      {can("SKU_MAPPING_MANAGE") ? "Sửa" : "Xem"}
                    </button>
                    {can("PRODUCT_MANAGE") && (
                      <button className={`link ${sku.status === "ACTIVE" ? "danger" : ""}`} onClick={() => void toggle(sku)}>
                        {sku.status === "ACTIVE" ? "Ngừng" : "Bán lại"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={list.data} onPage={setPage} />
      </section>
      {editing && (
        <BundleForm
          bundle={editing === "new" ? null : editing}
          readOnly={!can("SKU_MAPPING_MANAGE")}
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

interface ComponentRow {
  skuId: string;
  skuCode: string;
  name: string;
  quantity: number;
}

function BundleForm({
  bundle,
  readOnly,
  onClose,
  onSaved,
}: {
  bundle: Bundle | null;
  readOnly: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    skuCode: bundle?.sku.skuCode ?? "",
    name: bundle?.sku.name ?? "",
    salePrice: bundle ? String(bundle.sku.salePrice) : "",
    barcode: bundle?.sku.barcode ?? "",
  });
  const [components, setComponents] = useState<ComponentRow[]>(
    bundle?.components.map((c) => ({ skuId: c.skuId, skuCode: c.skuCode, name: c.name, quantity: c.quantity })) ?? [],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      skuCode: form.skuCode.trim(),
      name: form.name.trim(),
      salePrice: Number(form.salePrice || 0),
      barcode: blank(form.barcode),
      components: components.map((c) => ({ skuId: c.skuId, quantity: c.quantity })),
    };
    const ok = await run(() => (bundle ? api.put(`${BASE}/bundles/${bundle.sku.skuId}`, body) : api.post(`${BASE}/bundles`, body)));
    if (ok) onSaved();
  }

  return (
    <Modal
      title={bundle ? `SKU gói ${bundle.sku.skuCode} · phiên bản ${bundle.versionNo}` : "Tạo SKU gói"}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose}>Đóng</button>
          {!readOnly && (
            <button className="primary" form="bundle-form" disabled={busy || components.length === 0}>
              Lưu
            </button>
          )}
        </>
      }
    >
      <form id="bundle-form" onSubmit={submit}>
        <Alert message={message} />
        <div className="form-grid">
          <label>
            Mã gói *
            <input value={form.skuCode} required disabled={readOnly || bundle?.sku.codeLocked} onChange={(e) => setForm({ ...form, skuCode: e.target.value })} />
          </label>
          <label>
            Tên gói *
            <input value={form.name} required disabled={readOnly} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            Giá bán (₫) *
            <input inputMode="numeric" required disabled={readOnly} value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value.replace(/\D/g, "") })} />
          </label>
          <label>
            Mã vạch
            <input value={form.barcode} disabled={readOnly} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
          </label>
        </div>
        <h3>Thành phần</h3>
        {!readOnly && (
          <SkuPicker
            kind="STANDARD"
            exclude={components.map((c) => c.skuId)}
            onPick={(sku) => setComponents([...components, { skuId: sku.skuId, skuCode: sku.skuCode, name: sku.name, quantity: 1 }])}
          />
        )}
        <table style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Tên</th>
              <th className="num">Số lượng trong gói</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {components.map((c, index) => (
              <tr key={c.skuId}>
                <td className="mono">{c.skuCode}</td>
                <td>{c.name}</td>
                <td className="num">
                  <input
                    className="qty"
                    type="number"
                    min={1}
                    disabled={readOnly}
                    value={c.quantity}
                    onChange={(e) => setComponents(components.map((row, i) => (i === index ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row)))}
                  />
                </td>
                <td className="actions">
                  {!readOnly && (
                    <button type="button" className="icon" onClick={() => setComponents(components.filter((_, i) => i !== index))}>
                      ×
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {components.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">
                  Chọn ít nhất một SKU thành phần.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {bundle && <p className="hint">Sửa thành phần tạo phiên bản mới; đơn cũ giữ thành phần của phiên bản lúc đặt.</p>}
      </form>
    </Modal>
  );
}
