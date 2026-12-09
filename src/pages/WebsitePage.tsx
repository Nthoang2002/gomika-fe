import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import { useSession } from "../session";
import type { Page, ProductSummary, WarehouseDetail } from "../types";
import { Alert, Badge, BASE, Empty, money, PageHead, Pager, query, useAction, useLoad } from "../ui";

export interface WebsiteSettings {
  websiteId: string;
  code: string;
  name: string;
  status: "ACTIVE" | "DISABLED";
  publishedProductCount: number;
  warehouseId: string | null;
  warehouseName: string | null;
  warehouseCountingStock: boolean;
  channelAccountId: string | null;
  shippingFee: number;
  freeShippingFrom: number | null;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferNote: string | null;
  acceptingOrders: boolean;
}

interface Publication {
  productId: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  title: string | null;
  sellableVariantCount: number;
  visible: boolean;
}

const W = `${BASE}/website`;

/** Website bán hàng: settings for checkout and which products the storefront shows. */
export function WebsitePage() {
  const { can } = useSession();
  const site = useLoad(
    () =>
      api.get<WebsiteSettings>(W).catch((e) => {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }),
    [],
  );
  return (
    <div>
      <PageHead
        title="Website bán hàng"
        sub="Website lấy sản phẩm, giá và tồn từ Gomika. Đơn khách đặt trên website vào Danh sách đơn ở kênh Website."
      />
      {site.error && <div className="alert error">{site.error}</div>}
      {!site.loading && !site.error && (
        <>
          <SettingsCard site={site.data} canEdit={can("BUSINESS_UPDATE")} onSaved={(s) => site.setData(s)} />
          {site.data && <PublishCard canPublish={can("PRODUCT_MANAGE")} onChange={() => void site.reload()} />}
        </>
      )}
    </div>
  );
}

function SettingsCard({ site, canEdit, onSaved }: { site: WebsiteSettings | null; canEdit: boolean; onSaved: (s: WebsiteSettings) => void }) {
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    code: site?.code ?? "",
    name: site?.name ?? "",
    enabled: site ? site.status === "ACTIVE" : false,
    warehouseId: site?.warehouseId ?? "",
    shippingFee: String(site?.shippingFee ?? 0),
    freeShippingFrom: site?.freeShippingFrom ? String(site.freeShippingFrom) : "",
    codEnabled: site?.codEnabled ?? true,
    bankTransferEnabled: site?.bankTransferEnabled ?? false,
    bankTransferNote: site?.bankTransferNote ?? "",
  });
  useEffect(() => {
    if (!form.warehouseId && warehouses.data?.length) {
      const preferred = warehouses.data.find((w) => w.isDefault) ?? warehouses.data[0];
      setForm((f) => ({ ...f, warehouseId: preferred.warehouseId }));
    }
  }, [warehouses.data, form.warehouseId]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const chosen = warehouses.data?.find((w) => w.warehouseId === form.warehouseId);
  const digits = (v: string) => Number(v.replace(/[^0-9]/g, "") || 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    let saved: WebsiteSettings | null = null;
    const ok = await run(async () => {
      saved = await api.put<WebsiteSettings>(W, {
        code: form.code.trim().toLowerCase(),
        name: form.name.trim(),
        enabled: form.enabled,
        warehouseId: form.warehouseId || null,
        shippingFee: digits(form.shippingFee),
        freeShippingFrom: digits(form.freeShippingFrom),
        codEnabled: form.codEnabled,
        bankTransferEnabled: form.bankTransferEnabled,
        bankTransferNote: form.bankTransferNote.trim(),
      });
    }, "Đã lưu cài đặt website.");
    if (ok && saved) onSaved(saved);
  }

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <h3 style={{ margin: 0 }}>Cài đặt</h3>
        {site &&
          (site.acceptingOrders ? (
            <Badge tone="green">Đang nhận đơn</Badge>
          ) : (
            <Badge tone="amber">Chưa nhận đơn</Badge>
          ))}
      </div>
      {site && !site.acceptingOrders && (
        <div className="alert" style={{ marginTop: 12 }}>
          Website chưa nhận đơn vì:{" "}
          {[
            site.status !== "ACTIVE" && "website đang tắt",
            !site.warehouseCountingStock && (
              <span key="w">
                kho “{site.warehouseName}” chưa chốt tồn đầu kỳ (<Link to="/app/opening-stock">chốt tồn đầu kỳ</Link>)
              </span>
            ),
            !site.codEnabled && !site.bankTransferEnabled && "chưa bật cách thanh toán nào",
          ]
            .filter(Boolean)
            .map((x, i) => (
              <span key={i}>
                {i > 0 ? "; " : ""}
                {x}
              </span>
            ))}
          .
        </div>
      )}
      <Alert message={message} />
      <form className="form-grid" onSubmit={submit} style={{ marginTop: 12 }}>
        <label>
          Mã website
          <input value={form.code} required pattern="[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?" disabled={!canEdit} onChange={(e) => set("code", e.target.value)} />
          <span className="hint">Storefront cấu hình GOMIKA_WEBSITE_CODE bằng mã này.</span>
        </label>
        <label>
          Tên website
          <input value={form.name} required maxLength={150} disabled={!canEdit} onChange={(e) => set("name", e.target.value)} />
        </label>
        <label>
          Kho phục vụ website
          <select value={form.warehouseId} disabled={!canEdit} onChange={(e) => set("warehouseId", e.target.value)}>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouseId} value={w.warehouseId} disabled={w.status !== "ACTIVE" || !w.allowOrders}>
                {w.name}
                {w.status !== "ACTIVE" ? " (ngừng)" : !w.allowOrders ? " (không nhận đơn)" : !w.openingLocked ? " (chưa chốt tồn)" : ""}
              </option>
            ))}
          </select>
          <span className="hint">Tồn hiện trên website và hàng giữ cho đơn website đều ở kho này{chosen && !chosen.openingLocked ? ". Kho chưa chốt tồn đầu kỳ." : "."}</span>
        </label>
        <label>
          Phí giao hàng (đ)
          <input inputMode="numeric" value={form.shippingFee} disabled={!canEdit} onChange={(e) => set("shippingFee", e.target.value)} />
        </label>
        <label>
          Miễn phí giao từ (đ)
          <input inputMode="numeric" value={form.freeShippingFrom} placeholder="Không miễn phí" disabled={!canEdit} onChange={(e) => set("freeShippingFrom", e.target.value)} />
        </label>
        <div style={{ display: "grid", gap: 6 }}>
          <span>Thanh toán</span>
          <label className="checkbox">
            <input type="checkbox" checked={form.codEnabled} disabled={!canEdit} onChange={(e) => set("codEnabled", e.target.checked)} />
            Thanh toán khi nhận hàng (COD)
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={form.bankTransferEnabled} disabled={!canEdit} onChange={(e) => set("bankTransferEnabled", e.target.checked)} />
            Chuyển khoản (shop tự xác nhận khi thấy tiền về)
          </label>
        </div>
        {form.bankTransferEnabled && (
          <label style={{ gridColumn: "1 / -1" }}>
            Thông tin chuyển khoản cho khách
            <textarea
              rows={3}
              value={form.bankTransferNote}
              required
              maxLength={1000}
              placeholder="Ngân hàng, số tài khoản, chủ tài khoản"
              disabled={!canEdit}
              onChange={(e) => set("bankTransferNote", e.target.value)}
            />
          </label>
        )}
        <label className="checkbox" style={{ gridColumn: "1 / -1" }}>
          <input type="checkbox" checked={form.enabled} disabled={!canEdit} onChange={(e) => set("enabled", e.target.checked)} />
          Bật website (khách xem được sản phẩm đã xuất bản và đặt hàng)
        </label>
        {canEdit && (
          <div style={{ gridColumn: "1 / -1" }}>
            <button className="primary" disabled={busy}>
              {site ? "Lưu cài đặt" : "Tạo website"}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}

function PublishCard({ canPublish, onChange }: { canPublish: boolean; onChange: () => void }) {
  const [page, setPage] = useState(0);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const products = useLoad(() => api.get<Page<ProductSummary>>(`${BASE}/products${query({ q: search, page, size: 30 })}`), [search, page]);
  const publications = useLoad(() => api.get<Page<Publication>>(`${W}/products${query({ size: 200 })}`), []);
  const { message, busy, run } = useAction();
  const byProduct = new Map((publications.data?.items ?? []).map((p) => [p.productId, p]));

  async function toggle(product: ProductSummary, publish: boolean) {
    const ok = await run(
      () => api.put(`${W}/products/${product.productId}`, { published: publish }),
      publish ? `Đã xuất bản ${product.name}.` : `Đã gỡ ${product.name} khỏi website.`,
    );
    if (ok) {
      await publications.reload();
      onChange();
    }
  }

  return (
    <section className="card flush striped-list">
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(0);
          setSearch(q.trim());
        }}
      >
        <strong style={{ marginRight: 8 }}>Sản phẩm trên website</strong>
        <input className="grow" value={q} placeholder="Tìm sản phẩm" aria-label="Tìm sản phẩm" onChange={(e) => setQ(e.target.value)} />
      </form>
      <div style={{ padding: "0 16px" }}>
        <Alert message={message} />
      </div>
      {products.error && <div className="alert error">{products.error}</div>}
      {products.data && products.data.items.length === 0 ? (
        <Empty>Chưa có sản phẩm.</Empty>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th className="num">Giá bán</th>
                <th>Trên website</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(products.data?.items ?? []).map((p) => {
                const pub = byProduct.get(p.productId);
                const published = pub?.status === "PUBLISHED";
                return (
                  <tr key={p.productId}>
                    <td>
                      <Link className="strong" to={`/app/products/${p.productId}`}>
                        {p.name}
                      </Link>
                      <div className="sub">
                        {p.code}
                        {pub ? ` · /san-pham/${pub.slug}` : ""}
                      </div>
                    </td>
                    <td className="num">{p.minSalePrice === p.maxSalePrice ? money(p.minSalePrice) : `${money(p.minSalePrice)} – ${money(p.maxSalePrice)}`}</td>
                    <td>
                      {published ? (
                        pub.visible ? <Badge tone="green">Đang hiện</Badge> : <Badge tone="amber">Đã xuất bản, đang ẩn</Badge>
                      ) : (
                        <Badge>Chưa xuất bản</Badge>
                      )}
                    </td>
                    <td className="actions">
                      {canPublish && (
                        <button className="link" disabled={busy} onClick={() => void toggle(p, !published)}>
                          {published ? "Gỡ khỏi website" : "Xuất bản"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={products.data ?? null} onPage={setPage} />
    </section>
  );
}
