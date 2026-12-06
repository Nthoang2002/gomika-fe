import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { useSession } from "../session";
import type { Page, PriceChange, Product, ProductSummary, StockLevel, StockPage } from "../types";
import { BASE, blank, comingSoon, dateTime, money, num, query, useAction, useLoad } from "../ui";
import {
  DS,
  Drawer,
  Head,
  Icon,
  Loading,
  Msg,
  Pages,
  Pill,
  slugify,
  Stat,
  Thumb,
  useWebsite,
} from "./kit";

const STATUS_PILL = (status: string) => (status === "ACTIVE" ? <Pill tone="green">Đang bán</Pill> : <Pill>Ngừng bán</Pill>);

function priceRange(p: { minSalePrice: number; maxSalePrice: number }) {
  return p.minSalePrice === p.maxSalePrice ? money(p.minSalePrice) : `${money(p.minSalePrice)} – ${money(p.maxSalePrice)}`;
}

/** 03 · Sản phẩm (+ 04 · Thêm sản phẩm as a drawer). */
export function DsProducts() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const search = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const status = params.get("status") ?? "";
  const page = Number(params.get("page") ?? 0);
  const [adding, setAdding] = useState(false);

  const list = useLoad(
    () => api.get<Page<ProductSummary>>(`${BASE}/products${query({ q: search, category, status, page, size: 20 })}`),
    [search, category, status, page],
  );
  const counts = useLoad(async () => {
    const [all, active, inactive] = await Promise.all([
      api.get<Page<ProductSummary>>(`${BASE}/products?size=1`),
      api.get<Page<ProductSummary>>(`${BASE}/products?size=1&status=ACTIVE`),
      api.get<Page<ProductSummary>>(`${BASE}/products?size=1&status=INACTIVE`),
    ]);
    const low = can("STOCK_VIEW") ? await api.get<StockPage>(`${BASE}/inventory/stock?size=1&level=LOW&status=ACTIVE`) : null;
    return { all: all.totalItems, active: active.totalItems, inactive: inactive.totalItems, low: low?.totalItems ?? null };
  }, []);
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);

  function set(next: Record<string, string>) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k);
    if (!("page" in next)) p.delete("page");
    setParams(p);
  }

  return (
    <div>
      <Head crumbs={[{ label: "Sản phẩm" }]} title="Quản lý sản phẩm" sub="Danh sách sản phẩm và SKU trong hệ thống Gomika">
        {can("PRODUCT_MANAGE") && (
          <>
            <button type="button" className="outline-blue" onClick={() => navigate("/app/products/import")}>
              Nhập Excel
            </button>
            <button type="button" className="primary" onClick={() => setAdding(true)}>
              + Thêm sản phẩm
            </button>
          </>
        )}
      </Head>
      <div className="ds-stats">
        <Stat icon="box" label="Tổng sản phẩm" value={counts.data ? num(counts.data.all) : "—"} />
        <Stat icon="tag" tone="green" label="Đang bán" value={counts.data ? num(counts.data.active) : "—"} />
        <Stat icon="clock" tone="gray" label="Ngừng bán" value={counts.data ? num(counts.data.inactive) : "—"} />
        <Stat icon="alert" tone="amber" label="Tồn kho thấp" value={counts.data?.low != null ? num(counts.data.low) : "—"} note="SKU sắp hết" />
      </div>
      <section className="ds-card flush">
        <form
          className="ds-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: q.trim() });
          }}
        >
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên sản phẩm, SKU, mã vạch…" aria-label="Tìm sản phẩm" />
          <select value={category} onChange={(e) => set({ category: e.target.value })} aria-label="Danh mục">
            <option value="">Tất cả danh mục</option>
            {(categories.data ?? []).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Trạng thái">
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang bán</option>
            <option value="INACTIVE">Ngừng bán</option>
          </select>
          {(search || category || status) && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setQ("");
                setParams(new URLSearchParams());
              }}
            >
              Xóa lọc
            </button>
          )}
        </form>
        {list.error && <div className="ds-alert error" style={{ margin: 16 }}>{list.error}</div>}
        {list.loading && !list.data ? (
          <Loading />
        ) : list.data && list.data.items.length === 0 ? (
          <div className="ds-empty">Không có sản phẩm phù hợp.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Sản phẩm</th>
                  <th>Danh mục</th>
                  <th>Brand</th>
                  <th className="num">SKU</th>
                  <th className="num">Giá bán</th>
                  <th className="num">Tồn kho</th>
                  <th>Trạng thái</th>
                  <th className="num">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(list.data?.items ?? []).map((p, i) => (
                  <tr key={p.productId}>
                    <td className="stt">{page * 20 + i + 1}</td>
                    <td>
                      <div className="ds-prod">
                        <Thumb src={p.imageUrl} />
                        <div>
                          <Link className="strong" to={`${DS}/products/${p.productId}`}>
                            {p.name}
                          </Link>
                          <div className="sub">{p.code}</div>
                        </div>
                      </div>
                    </td>
                    <td>{p.category ? <Pill tone="blue">{p.category}</Pill> : <span className="muted">—</span>}</td>
                    <td>{p.brand ?? "—"}</td>
                    <td className="num">{p.variantCount}</td>
                    <td className="num strong">{priceRange(p)}</td>
                    <td className="num">{p.onHand == null ? "—" : num(p.onHand)}</td>
                    <td>{STATUS_PILL(p.status)}</td>
                    <td className="num">
                      <Link to={`${DS}/products/${p.productId}`} aria-label={`Xem ${p.name}`} title="Xem, sửa">
                        <Icon name="edit" size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && (
          <Pages page={page} totalPages={list.data.totalPages} total={list.data.totalItems} unit="sản phẩm" onPage={(n) => set({ page: String(n) })} />
        )}
      </section>
      {adding && (
        <ProductDrawer
          categories={categories.data ?? []}
          onClose={() => setAdding(false)}
          onSaved={(p) => navigate(`${DS}/products/${p.productId}`)}
        />
      )}
    </div>
  );
}

/** Product code from the name: initials plus a short time stamp, e.g. "VCLP-4821". */
function codeFrom(name: string) {
  const letters = slugify(name)
    .split("-")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 6);
  return `${letters || "SP"}-${String(Date.now()).slice(-5)}`;
}

/** 04 · Thêm sản phẩm (and the simple edit of 05). One SKU is created with the product. */
function ProductDrawer({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product?: Product;
  categories: string[];
  onClose: () => void;
  onSaved: (p: Product) => void;
}) {
  const { message, busy, run } = useAction();
  const brands = useLoad(async () => {
    const page = await api.get<Page<ProductSummary>>(`${BASE}/products?size=200`);
    return Array.from(new Set(page.items.map((p) => p.brand).filter((b): b is string => !!b))).sort();
  }, []);
  const [form, setForm] = useState({
    name: product?.name ?? "",
    category: product?.category ?? "",
    brand: product?.brand ?? "",
    price: product ? "" : "",
    description: product?.description ?? "",
    imageUrl: product?.imageUrl ?? "",
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    let saved: Product | null = null;
    const ok = await run(async () => {
      if (product) {
        saved = await api.put<Product>(`${BASE}/products/${product.productId}`, {
          code: product.code,
          name: form.name.trim(),
          category: blank(form.category),
          brand: blank(form.brand),
          unit: product.unit,
          description: blank(form.description),
          imageUrl: blank(form.imageUrl),
          optionNames: product.optionNames ?? [],
          variants: product.variants.map((v) => ({
            skuId: v.skuId,
            skuCode: v.skuCode,
            optionValues: v.optionValues ?? [],
            barcode: v.barcode,
            salePrice: v.salePrice,
            weightGrams: v.weightGrams,
            imageUrl: v.imageUrl,
            initialCost: null,
          })),
        });
      } else {
        const code = codeFrom(form.name);
        saved = await api.post<Product>(`${BASE}/products`, {
          code,
          name: form.name.trim(),
          category: blank(form.category),
          brand: blank(form.brand),
          unit: null,
          description: blank(form.description),
          imageUrl: blank(form.imageUrl),
          optionNames: [],
          variants: [{ skuId: null, skuCode: code, optionValues: [], barcode: null, salePrice: Number(form.price.replace(/[^0-9]/g, "") || 0), weightGrams: null, imageUrl: null, initialCost: null }],
        });
      }
    });
    if (ok && saved) onSaved(saved);
  }

  return (
    <Drawer
      title={product ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary" form="ds-product-form" disabled={busy}>
            {busy ? "Đang lưu…" : product ? "Lưu thay đổi" : "Lưu sản phẩm"}
          </button>
        </>
      }
    >
      <form id="ds-product-form" className="ds-form" onSubmit={submit}>
        <Msg message={message} />
        <label>
          <span className="lab">Tên sản phẩm <span className="req">*</span></span>
          <input value={form.name} onChange={set("name")} placeholder="Nhập tên sản phẩm" required maxLength={255} autoFocus />
        </label>
        <label>
          <span className="lab">Danh mục <span className="req">*</span></span>
          <input list="ds-categories" value={form.category} onChange={set("category")} placeholder="Chọn hoặc gõ danh mục mới" required maxLength={100} />
          <datalist id="ds-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label>
          <span className="lab">Brand <span className="req">*</span></span>
          <input list="ds-brands" value={form.brand} onChange={set("brand")} placeholder="Chọn brand" required maxLength={100} />
          <datalist id="ds-brands">
            {(brands.data ?? []).map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </label>
        {!product && (
          <label>
            Giá bán
            <input inputMode="numeric" value={form.price} onChange={set("price")} placeholder="0 ₫" />
            <span className="hint">Tạo một SKU với giá này; thêm màu, size ở trang chi tiết.</span>
          </label>
        )}
        <label>
          Mô tả ngắn
          <textarea rows={3} value={form.description} onChange={set("description")} placeholder="Nhập mô tả ngắn về sản phẩm…" maxLength={5000} />
        </label>
        <label>
          Hình ảnh (đường dẫn)
          <input type="url" value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://…" maxLength={1000} />
          <span className="hint">Tải ảnh trực tiếp từ máy sắp ra mắt; hiện dán đường dẫn ảnh đã có.</span>
        </label>
        {form.imageUrl && (
          <div className="ds-gallery" style={{ gridTemplateColumns: "1fr" }}>
            <div className="main">
              <img src={form.imageUrl} alt="Ảnh sản phẩm" />
            </div>
          </div>
        )}
      </form>
    </Drawer>
  );
}

interface Publication {
  productId: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  title: string | null;
  shortDescription: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  sellableVariantCount: number;
  visible: boolean;
  updatedAt: string;
}

export async function loadPublication(productId: string) {
  try {
    return await api.get<Publication>(`${BASE}/website/products/${productId}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** 05 · Chi tiết sản phẩm. */
export function DsProductDetail() {
  const { productId = "" } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const product = useLoad(() => api.get<Product>(`${BASE}/products/${productId}`), [productId]);
  const stock = useLoad(
    () =>
      can("STOCK_VIEW") && product.data
        ? api.get<StockPage>(`${BASE}/inventory/stock${query({ q: product.data.code, size: 200 })}`)
        : Promise.resolve(null),
    [product.data?.code],
  );
  const pub = useLoad(() => loadPublication(productId), [productId]);
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);
  const [tab, setTab] = useState<"sku" | "web" | "history">("sku");
  const [editing, setEditing] = useState(false);
  const [stopping, setStopping] = useState(false);
  const { message, setMessage, busy, run } = useAction();

  const p = product.data;
  const byId = new Map((stock.data?.items ?? []).filter((r) => r.productId === productId).map((r) => [r.skuId, r]));

  if (product.error) return <div className="ds-alert error">{product.error}</div>;
  if (!p) return <Loading />;

  async function reopen() {
    const ok = await run(() => api.put(`${BASE}/products/${productId}/status`, { status: "ACTIVE", reason: null }), "Đã mở bán lại sản phẩm.");
    if (ok) void product.reload();
  }

  return (
    <div>
      <Head
        crumbs={[{ label: "Sản phẩm", to: `${DS}/products` }, { label: "Chi tiết sản phẩm" }]}
        title={p.name}
        badge={
          <>
            <span className="muted small">{p.code}</span>
            {STATUS_PILL(p.status)}
          </>
        }
      >
        <button type="button" onClick={() => navigate(`${DS}/products`)}>
          ← Quay lại
        </button>
        {can("PRODUCT_MANAGE") && (
          <>
            <button type="button" className="outline-blue" onClick={() => navigate(`${DS}/products/${productId}/publish`)}>
              Đăng lên website
            </button>
            <button type="button" className="outline-blue" onClick={() => setEditing(true)}>
              Chỉnh sửa
            </button>
            {p.status === "ACTIVE" ? (
              <button type="button" className="outline-red" onClick={() => setStopping(true)}>
                Ngừng bán
              </button>
            ) : (
              <button type="button" className="outline-blue" disabled={busy} onClick={() => void reopen()}>
                Mở bán lại
              </button>
            )}
          </>
        )}
      </Head>
      <Msg message={message} />
      <div className="ds-grid-even">
        <section className="ds-card">
          <div className="ds-gallery">
            <div className="thumbs">
              <div className="on" style={p.imageUrl ? { background: `center / cover url(${JSON.stringify(p.imageUrl)})` } : undefined} />
              {p.variants
                .filter((v) => v.imageUrl)
                .slice(0, 3)
                .map((v) => (
                  <div key={v.skuId} style={{ background: `center / cover url(${JSON.stringify(v.imageUrl)})` }} />
                ))}
            </div>
            <div className="main">{p.imageUrl ? <img src={p.imageUrl} alt={p.name} /> : <span><Icon name="image" size={28} /><br />Ảnh sản phẩm</span>}</div>
          </div>
        </section>
        <section className="ds-card">
          <h2>Thông tin sản phẩm</h2>
          <dl className="ds-dl">
            <dt>Danh mục</dt>
            <dd>{p.category ?? "—"}</dd>
            <dt>Brand</dt>
            <dd>{p.brand ?? "—"}</dd>
            <dt>Mô tả</dt>
            <dd style={{ whiteSpace: "pre-line" }}>{p.description ?? "—"}</dd>
            <dt>Ngày tạo</dt>
            <dd>{dateTime(p.createdAt)}</dd>
            <dt>Cập nhật</dt>
            <dd>{dateTime(p.updatedAt)}</dd>
          </dl>
        </section>
      </div>
      <section className="ds-card flush">
        <div className="ds-tabs" role="tablist">
          {(
            [
              ["sku", "SKU / Variant"],
              ["web", "Thông tin website"],
              ["history", "Lịch sử giá"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          {tab === "sku" && can("PRODUCT_MANAGE") && (
            <button type="button" className="primary" style={{ alignSelf: "center", margin: "6px 0" }} onClick={() => navigate(`/app/products/${productId}`)}>
              + Thêm SKU
            </button>
          )}
        </div>
        {tab === "sku" && (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  {(p.optionNames?.length ? p.optionNames : ["Biến thể"]).map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                  <th className="num">Giá bán</th>
                  <th className="num">Tồn kho</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {p.variants.map((v) => {
                  const s = byId.get(v.skuId);
                  const names = p.optionNames?.length ? p.optionNames : ["Biến thể"];
                  return (
                    <tr key={v.skuId}>
                      <td className="strong">{v.skuCode}</td>
                      {names.map((n, i) => (
                        <td key={n}>{v.optionValues?.[i] ?? "—"}</td>
                      ))}
                      <td className="num">{money(v.salePrice)}</td>
                      <td className="num">{s ? num(s.available) : "—"}</td>
                      <td>
                        {v.status !== "ACTIVE" ? (
                          <Pill>Ngừng bán</Pill>
                        ) : s?.level === "OUT_OF_STOCK" ? (
                          <Pill tone="red">Hết hàng</Pill>
                        ) : s?.level === "LOW" ? (
                          <Pill tone="amber">Sắp hết hàng</Pill>
                        ) : (
                          <Pill tone="green">Đang bán</Pill>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="ds-foot">Tồn kho là số có thể bán (tổng các kho) theo Gomika. Thêm, sửa SKU mở trình sửa sản phẩm của Gomika.</div>
          </div>
        )}
        {tab === "web" && (
          <div style={{ padding: 16 }}>
            {pub.loading ? (
              <Loading />
            ) : !pub.data ? (
              <div className="ds-empty">
                Sản phẩm chưa đưa lên website. <Link to={`${DS}/products/${productId}/publish`}>Đăng lên website</Link>
              </div>
            ) : (
              <dl className="ds-dl">
                <dt>Trạng thái</dt>
                <dd>
                  {pub.data.status === "PUBLISHED" ? (
                    pub.data.visible ? <Pill tone="green">Đang hiển thị</Pill> : <Pill tone="amber">Đã xuất bản, đang ẩn</Pill>
                  ) : (
                    <Pill>Bản nháp</Pill>
                  )}
                </dd>
                <dt>Tên trên web</dt>
                <dd>{pub.data.title ?? p.name}</dd>
                <dt>Đường dẫn</dt>
                <dd>/san-pham/{pub.data.slug}</dd>
                <dt>Mô tả ngắn</dt>
                <dd>{pub.data.shortDescription ?? "—"}</dd>
                <dt>Tiêu đề SEO</dt>
                <dd>{pub.data.seoTitle ?? "Dùng mặc định"}</dd>
                <dt>Mô tả SEO</dt>
                <dd>{pub.data.seoDescription ?? "Dùng mặc định"}</dd>
                <dt>Xuất bản lúc</dt>
                <dd>{dateTime(pub.data.publishedAt)}</dd>
                <dt>SKU hiện trên web</dt>
                <dd>{pub.data.sellableVariantCount}</dd>
              </dl>
            )}
          </div>
        )}
        {tab === "history" && <PriceHistory product={p} />}
      </section>
      {editing && (
        <ProductDrawer
          product={p}
          categories={categories.data ?? []}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            product.setData(saved);
            setEditing(false);
            setMessage({ kind: "info", text: "Đã lưu sản phẩm." });
          }}
        />
      )}
      {stopping && (
        <StopDrawer
          product={p}
          onClose={() => setStopping(false)}
          onDone={() => {
            setStopping(false);
            setMessage({ kind: "info", text: "Đã ngừng bán sản phẩm." });
            void product.reload();
          }}
        />
      )}
    </div>
  );
}

function StopDrawer({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: () => void }) {
  const { message, busy, run } = useAction();
  const [reason, setReason] = useState("");
  const [confirmBundle, setConfirmBundle] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      api.put(`${BASE}/products/${product.productId}/status`, { status: "INACTIVE", reason: blank(reason), confirmBundleImpact: confirmBundle || null }),
    );
    if (ok) onDone();
  }
  return (
    <Drawer
      title="Ngừng bán sản phẩm"
      sub={product.code}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary" form="ds-stop" disabled={busy} style={{ background: "var(--ds-red)", borderColor: "var(--ds-red)" }}>
            Ngừng bán
          </button>
        </>
      }
    >
      <form id="ds-stop" className="ds-form" onSubmit={submit}>
        <Msg message={message} />
        <p className="muted small" style={{ margin: 0 }}>
          Tất cả SKU của “{product.name}” ngừng bán trên mọi kênh, kể cả website. Đơn đã đặt vẫn xử lý bình thường.
        </p>
        <label>
          Lý do
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Ví dụ: hết mẫu, đổi nhà cung cấp" />
        </label>
        <label className="checkbox" style={{ fontWeight: 400 }}>
          <input type="checkbox" checked={confirmBundle} onChange={(e) => setConfirmBundle(e.target.checked)} />
          Tôi đồng ý ngừng cả các SKU gói có chứa sản phẩm này (nếu có)
        </label>
      </form>
    </Drawer>
  );
}

function PriceHistory({ product }: { product: Product }) {
  const history = useLoad(async () => {
    const rows = await Promise.all(
      product.variants.map(async (v) => (await api.get<PriceChange[]>(`${BASE}/skus/${v.skuId}/price-history`)).map((h) => ({ ...h, skuCode: v.skuCode }))),
    );
    return rows.flat().sort((a, b) => b.changedAt.localeCompare(a.changedAt));
  }, [product.productId]);
  if (history.error) return <div className="ds-alert error" style={{ margin: 16 }}>{history.error}</div>;
  if (!history.data) return <Loading />;
  if (history.data.length === 0) return <div className="ds-empty">Chưa có thay đổi giá.</div>;
  return (
    <div className="ds-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Thời điểm</th>
            <th>SKU</th>
            <th className="num">Giá cũ</th>
            <th className="num">Giá mới</th>
          </tr>
        </thead>
        <tbody>
          {history.data.map((h, i) => (
            <tr key={i}>
              <td>{dateTime(h.changedAt)}</td>
              <td className="strong">{h.skuCode}</td>
              <td className="num">{money(h.oldPrice)}</td>
              <td className="num strong">{money(h.newPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Every product (page by page, at most 2 000) for screens that group them. */
export async function loadAllProducts() {
  const items: ProductSummary[] = [];
  let page = 0;
  let totalPages = 1;
  do {
    const batch = await api.get<Page<ProductSummary>>(`${BASE}/products${query({ page, size: 200 })}`);
    items.push(...batch.items);
    totalPages = batch.totalPages;
    page += 1;
  } while (page < totalPages && page < 10);
  return items;
}

/** 07 · Danh mục. Gomika keeps the category as a product field, so the list is built from products. */
export function DsCategories() {
  const products = useLoad(loadAllProducts, []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const rows = useMemo(() => {
    const map = new Map<string, { name: string; count: number; active: number }>();
    for (const p of products.data ?? []) {
      const name = p.category ?? "";
      if (!name) continue;
      const row = map.get(name) ?? { name, count: 0, active: 0 };
      row.count += 1;
      if (p.status === "ACTIVE") row.active += 1;
      map.set(name, row);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [products.data]);
  const uncategorized = (products.data ?? []).filter((p) => !p.category).length;
  const shown = rows.filter(
    (r) =>
      (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())) &&
      (!status || (status === "ACTIVE" ? r.active > 0 : r.active === 0)),
  );
  return (
    <div>
      <Head crumbs={[{ label: "Danh mục" }]} title="Danh mục">
        <button type="button" className="primary" onClick={() => comingSoon("Thêm danh mục riêng")}>
          + Thêm danh mục
        </button>
      </Head>
      <div className="ds-alert">
        Danh mục được tạo khi gán cho sản phẩm (ở Thêm / Sửa sản phẩm). Đường dẫn, mô tả và bật/tắt riêng từng danh mục sắp ra mắt.
      </div>
      <section className="ds-card flush">
        <div className="ds-toolbar">
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên danh mục…" aria-label="Tìm danh mục" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Trạng thái">
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
        </div>
        {products.error && <div className="ds-alert error" style={{ margin: 16 }}>{products.error}</div>}
        {products.loading ? (
          <Loading />
        ) : shown.length === 0 ? (
          <div className="ds-empty">Chưa có danh mục nào.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Tên danh mục</th>
                  <th>Slug</th>
                  <th className="num">Số sản phẩm</th>
                  <th className="num">Đang bán</th>
                  <th>Trạng thái</th>
                  <th className="num">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={r.name}>
                    <td className="stt">{i + 1}</td>
                    <td className="strong">{r.name}</td>
                    <td className="muted">{slugify(r.name)}</td>
                    <td className="num">{r.count}</td>
                    <td className="num">{r.active}</td>
                    <td>{r.active > 0 ? <Pill tone="green">Đang hoạt động</Pill> : <Pill>Ngừng hoạt động</Pill>}</td>
                    <td className="num">
                      <Link to={`${DS}/products?category=${encodeURIComponent(r.name)}`}>Xem sản phẩm</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="ds-foot">
          <span>
            {shown.length} danh mục{uncategorized ? ` · ${uncategorized} sản phẩm chưa có danh mục` : ""}
          </span>
        </div>
      </section>
    </div>
  );
}

const LEVEL: Record<StockLevel, { label: string; tone: string }> = {
  IN_STOCK: { label: "Còn hàng", tone: "green" },
  LOW: { label: "Sắp hết", tone: "amber" },
  OUT_OF_STOCK: { label: "Hết hàng", tone: "red" },
};

/** 08 · Tồn kho (từ Gomika): read-only stock of the warehouse that serves the website. */
export function DsStock() {
  const site = useWebsite();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [page, setPage] = useState(0);
  const warehouseId = site.data?.warehouseId ?? "";
  const ready = !site.loading;
  const list = useLoad(
    () => (ready ? api.get<StockPage>(`${BASE}/inventory/stock${query({ warehouseId, q: search, level, status: "ACTIVE", page, size: 20 })}`) : Promise.resolve(null)),
    [ready, warehouseId, search, level, page],
  );
  const counts = useLoad(async () => {
    if (!ready) return null;
    const base = { warehouseId, status: "ACTIVE", size: 1 };
    const [all, low, out] = await Promise.all([
      api.get<StockPage>(`${BASE}/inventory/stock${query(base)}`),
      api.get<StockPage>(`${BASE}/inventory/stock${query({ ...base, level: "LOW" })}`),
      api.get<StockPage>(`${BASE}/inventory/stock${query({ ...base, level: "OUT_OF_STOCK" })}`),
    ]);
    return { all: all.totalItems, low: low.totalItems, out: out.totalItems };
  }, [ready, warehouseId]);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  useEffect(() => {
    if (list.data) setLoadedAt(new Date());
  }, [list.data]);

  return (
    <div>
      <Head
        crumbs={[{ label: "Tồn kho" }]}
        title="Tồn kho"
        sub={
          <>
            Số liệu đọc trực tiếp từ Gomika{site.data?.warehouseName ? `, kho phục vụ website: ${site.data.warehouseName}` : ", tổng các kho"}
            {loadedAt ? ` · cập nhật ${loadedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : ""}. Có thể bán = Tồn kho − Đang giữ. Nhập, xuất và điều chỉnh tồn thực hiện trên Gomika.
          </>
        }
      >
        <button type="button" onClick={() => void list.reload()}>
          Làm mới
        </button>
      </Head>
      <div className="ds-stats">
        <Stat icon="tag" label="Tổng SKU" value={counts.data ? num(counts.data.all) : "—"} />
        <Stat icon="alert" tone="amber" label="Sắp hết hàng" value={counts.data ? num(counts.data.low) : "—"} />
        <Stat icon="box" tone="red" label="Hết hàng" value={counts.data ? num(counts.data.out) : "—"} />
      </div>
      <section className="ds-card flush">
        <form
          className="ds-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setSearch(q.trim());
          }}
        >
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo sản phẩm, mã SKU…" aria-label="Tìm SKU" />
          <select
            value={level}
            onChange={(e) => {
              setPage(0);
              setLevel(e.target.value);
            }}
            aria-label="Trạng thái tồn"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="IN_STOCK">Còn hàng</option>
            <option value="LOW">Sắp hết</option>
            <option value="OUT_OF_STOCK">Hết hàng</option>
          </select>
        </form>
        {list.error && <div className="ds-alert error" style={{ margin: 16 }}>{list.error}</div>}
        {!list.data ? (
          <Loading />
        ) : list.data.items.length === 0 ? (
          <div className="ds-empty">Không có SKU phù hợp.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>SKU</th>
                  <th>Biến thể</th>
                  <th className="num">Tồn kho</th>
                  <th className="num">Đang giữ</th>
                  <th className="num">Có thể bán</th>
                  <th className="num">Bán 7 ngày</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((r, i) => (
                  <tr key={r.skuId}>
                    <td className="stt">{page * 20 + i + 1}</td>
                    <td className="minw">
                      {r.productId ? (
                        <Link className="strong" to={`${DS}/products/${r.productId}`}>
                          {r.skuCode}
                        </Link>
                      ) : (
                        <span className="strong">{r.skuCode}</span>
                      )}
                      <div className="sub">{r.productName ?? r.name}</div>
                    </td>
                    <td>{r.optionValues?.length ? r.optionValues.join(" - ") : "—"}</td>
                    <td className="num">{num(r.onHand)}</td>
                    <td className="num">{num(r.reserved)}</td>
                    <td className="num strong">{num(r.available)}</td>
                    <td className="num">{num(r.soldLast7Days)}</td>
                    <td>{!r.declared ? <Pill>Chưa khai báo</Pill> : <Pill tone={LEVEL[r.level].tone}>{LEVEL[r.level].label}</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && <Pages page={page} totalPages={list.data.totalPages} total={list.data.totalItems} unit="SKU" onPage={setPage} />}
      </section>
    </div>
  );
}


