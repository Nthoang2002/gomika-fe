import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Page, Product, ProductSummary } from "../types";
import { BASE, money, query, useAction, useLoad } from "../ui";
import { loadPublication } from "./DsProducts";
import { DS, Head, Icon, Loading, Msg, Pages, Pill, slugify, Thumb, useWebsite } from "./kit";

/** 06 · Đăng sản phẩm lên website: pick a product, then write its web content and publish. */
export function DsPublishPick() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const list = useLoad(() => api.get<Page<ProductSummary>>(`${BASE}/products${query({ q: search, status: "ACTIVE", page, size: 20 })}`), [search, page]);
  return (
    <div>
      <Head crumbs={[{ label: "Đăng sản phẩm lên website" }]} title="Đăng sản phẩm lên website" sub="Chọn sản phẩm đang bán trong Gomika để viết nội dung và đưa lên website." />
      <section className="ds-card flush">
        <form
          className="ds-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(0);
            setSearch(q.trim());
          }}
        >
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" />
        </form>
        {!list.data ? (
          <Loading />
        ) : list.data.items.length === 0 ? (
          <div className="ds-empty">Không có sản phẩm đang bán.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <tbody>
                {list.data.items.map((p) => (
                  <tr key={p.productId}>
                    <td>
                      <div className="ds-prod">
                        <Thumb src={p.imageUrl} />
                        <div>
                          <span className="strong">{p.name}</span>
                          <div className="sub">{p.code}</div>
                        </div>
                      </div>
                    </td>
                    <td className="num">{money(p.minSalePrice)}</td>
                    <td className="num">
                      <button type="button" className="outline-blue" onClick={() => navigate(`${DS}/products/${p.productId}/publish`)}>
                        Chọn
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && <Pages page={page} totalPages={list.data.totalPages} total={list.data.totalItems} unit="sản phẩm" onPage={setPage} />}
      </section>
    </div>
  );
}

export function DsPublish() {
  const { productId = "" } = useParams();
  const { can } = useSession();
  const navigate = useNavigate();
  const site = useWebsite();
  const product = useLoad(() => api.get<Product>(`${BASE}/products/${productId}`), [productId]);
  const pub = useLoad(() => loadPublication(productId), [productId]);
  const { message, busy, run } = useAction();
  const [form, setForm] = useState<{ title: string; shortDescription: string; slug: string; seoTitle: string; seoDescription: string } | null>(null);
  const [seoOpen, setSeoOpen] = useState(false);

  useEffect(() => {
    if (form || !product.data || pub.loading) return;
    const p = product.data;
    setForm({
      title: pub.data?.title ?? p.name,
      shortDescription: pub.data?.shortDescription ?? "",
      slug: pub.data?.slug ?? "",
      seoTitle: pub.data?.seoTitle ?? "",
      seoDescription: pub.data?.seoDescription ?? "",
    });
  }, [product.data, pub.loading, pub.data, form]);

  if (product.error) return <div className="ds-alert error">{product.error}</div>;
  if (!product.data || !form) return <Loading />;
  const p = product.data;
  const images = [p.imageUrl, ...p.variants.map((v) => v.imageUrl)].filter((u): u is string => !!u);
  const uniqueImages = Array.from(new Set(images));
  const step1 = form.title.trim() !== "" && form.shortDescription.trim() !== "";
  const step2 = uniqueImages.length > 0;
  const missing = [!form.title.trim() && "tên trên web", !form.shortDescription.trim() && "mô tả ngắn"].filter(Boolean) as string[];
  const published = pub.data?.status === "PUBLISHED";
  const minPrice = Math.min(...p.variants.filter((v) => v.status === "ACTIVE").map((v) => v.salePrice));
  const slug = form.slug.trim() || slugify(form.title || p.name);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  async function save(publish: boolean) {
    if (!form) return;
    const ok = await run(
      () =>
        api.put(`${BASE}/website/products/${productId}`, {
          slug: form.slug.trim() || null,
          title: form.title.trim() || null,
          shortDescription: form.shortDescription.trim() || null,
          seoTitle: form.seoTitle.trim() || null,
          seoDescription: form.seoDescription.trim() || null,
          published: publish,
        }),
      publish ? "Đã đăng sản phẩm lên website." : published ? "Đã gỡ sản phẩm khỏi website, giữ bản nháp." : "Đã lưu nháp.",
    );
    if (ok) void pub.reload();
  }

  const canEdit = can("PRODUCT_MANAGE");
  return (
    <div>
      <Head
        crumbs={[{ label: "Sản phẩm", to: `${DS}/products` }, { label: "Đăng sản phẩm lên website" }]}
        title="Đăng sản phẩm lên website"
        sub={
          <>
            Sản phẩm: <b>{p.name}</b>{" "}
            {pub.data ? published ? <Pill tone="green">Đã đăng</Pill> : <Pill>Bản nháp</Pill> : <Pill>Chưa đăng</Pill>}
          </>
        }
      />
      {!site.loading && !site.data && (
        <div className="ds-alert warn">
          Cửa hàng chưa tạo website. Tạo website ở <Link to={`${DS}/settings`}>Cài đặt</Link> trước khi đăng sản phẩm.
        </div>
      )}
      {p.status !== "ACTIVE" && <div className="ds-alert warn">Sản phẩm đang ngừng bán nên sẽ không hiện trên website dù đã đăng.</div>}
      <Msg message={message} />
      <div className="ds-grid-2">
        <div>
          <section className="ds-card">
            <div className="ds-step">
              <span className={`n ${step1 ? "done" : ""}`}>{step1 ? "✓" : "1"}</span>
              <div>
                <b>Viết thông tin sản phẩm</b>
                <small>Những gì khách thấy trên trang sản phẩm</small>
              </div>
            </div>
            <div className="ds-form">
              <label>
                <span className="lab">Tên sản phẩm trên web <span className="req">*</span></span>
                <input value={form.title} onChange={set("title")} maxLength={255} disabled={!canEdit} />
                <span className="hint">Đường dẫn: {site.data ? `${site.data.code} ·` : ""} /san-pham/{slug}</span>
              </label>
              <label>
                <span className="lab">Mô tả ngắn <span className="req">*</span> <span className="counter">{form.shortDescription.length}/500</span></span>
                <textarea rows={3} value={form.shortDescription} onChange={set("shortDescription")} maxLength={500} disabled={!canEdit} placeholder="Một hai câu nổi bật về sản phẩm" />
              </label>
              <label>
                Mô tả chi tiết
                <textarea rows={5} value={p.description ?? ""} readOnly placeholder="Chưa có mô tả" />
                <span className="hint">
                  Lấy từ mô tả sản phẩm trong Gomika. <Link to={`${DS}/products/${productId}`}>Sửa ở chi tiết sản phẩm</Link>.
                </span>
              </label>
            </div>
          </section>
          <section className="ds-card">
            <div className="ds-step">
              <span className={`n ${step2 ? "done" : ""}`}>{step2 ? "✓" : "2"}</span>
              <div>
                <b>Hình ảnh</b>
                <small>Ảnh đầu tiên là ảnh chính trên website</small>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10 }}>
              {uniqueImages.map((src, i) => (
                <div key={src} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, border: i === 0 ? "2px solid var(--ds-blue)" : "1px solid var(--ds-border)", overflow: "hidden", background: "#f1f5fb" }}>
                  <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {i === 0 && (
                    <span className="ds-pill blue" style={{ position: "absolute", left: 6, bottom: 6 }}>
                      Ảnh chính
                    </span>
                  )}
                </div>
              ))}
              <div style={{ aspectRatio: "1", borderRadius: 10, border: "1px dashed #b9cbf3", display: "grid", placeItems: "center", textAlign: "center", color: "var(--ds-muted)", fontSize: 12, padding: 8 }}>
                <span>
                  <Icon name="lock" size={14} />
                  <br />
                  Tải ảnh lên sắp ra mắt
                </span>
              </div>
            </div>
            {!step2 && <p className="muted small">Sản phẩm chưa có ảnh. Thêm đường dẫn ảnh ở Chỉnh sửa sản phẩm.</p>}
          </section>
          <section className="ds-card">
            <button type="button" className="link" style={{ padding: 0, display: "flex", width: "100%", justifyContent: "space-between" }} aria-expanded={seoOpen} onClick={() => setSeoOpen((o) => !o)}>
              <span style={{ textAlign: "left" }}>
                <b style={{ color: "var(--ds-text)" }}>Tùy chỉnh hiển thị trên Google</b>
                <br />
                <small className="muted" style={{ fontWeight: 400 }}>
                  Không bắt buộc. Để trống sẽ dùng tên và mô tả ngắn.
                </small>
              </span>
              <span>{seoOpen ? "Thu gọn" : "Mở"}</span>
            </button>
            {seoOpen && (
              <div className="ds-form" style={{ marginTop: 12 }}>
                <label>
                  Đường dẫn
                  <input value={form.slug} onChange={set("slug")} maxLength={160} pattern="^$|^[a-z0-9]+(-[a-z0-9]+)*$" placeholder={slugify(form.title || p.name)} disabled={!canEdit} />
                </label>
                <label>
                  <span className="lab">Tiêu đề SEO <span className="counter">{form.seoTitle.length}/255</span></span>
                  <input value={form.seoTitle} onChange={set("seoTitle")} maxLength={255} placeholder={form.title} disabled={!canEdit} />
                </label>
                <label>
                  <span className="lab">Mô tả SEO <span className="counter">{form.seoDescription.length}/320</span></span>
                  <textarea rows={3} value={form.seoDescription} onChange={set("seoDescription")} maxLength={320} placeholder={form.shortDescription} disabled={!canEdit} />
                </label>
                <div className="ds-google">
                  <div className="url">{site.data?.name ?? "website"} › san-pham › {slug}</div>
                  <div className="t">{form.seoTitle || form.title || p.name}</div>
                  <div className="d">{form.seoDescription || form.shortDescription || "Chưa có mô tả."}</div>
                </div>
              </div>
            )}
          </section>
        </div>
        <aside className="ds-card" style={{ position: "sticky", top: 76 }}>
          <div className="muted small" style={{ marginBottom: 8 }}>
            Xem trước trên website
          </div>
          <div className="ds-preview">
            <div className="img">{uniqueImages[0] ? <img src={uniqueImages[0]} alt="" /> : <Icon name="image" size={32} />}</div>
            <div className="body">
              <b>{form.title || p.name}</b>
              <div className="price">{Number.isFinite(minPrice) ? money(minPrice) : "—"}</div>
              <div className="muted">{form.shortDescription || "Mô tả ngắn sẽ hiện ở đây."}</div>
            </div>
          </div>
          {pub.data && (
            <p className="muted small" style={{ marginBottom: 0 }}>
              {pub.data.sellableVariantCount} SKU đang bán có giá sẽ hiện trên website.
            </p>
          )}
        </aside>
      </div>
      {canEdit && (
        <div className="ds-sticky-foot">
          <span className="msg">
            {missing.length ? `Còn thiếu: ${missing.join(", ")}.` : published ? "Sản phẩm đang được đăng. Lưu để cập nhật nội dung." : "Đủ thông tin để đăng."}
          </span>
          <button type="button" onClick={() => navigate(`${DS}/products/${productId}`)}>
            Hủy
          </button>
          <button type="button" className="outline-blue" disabled={busy || !site.data} onClick={() => void save(false)}>
            {published ? "Gỡ khỏi web" : "Lưu nháp"}
          </button>
          <button type="button" className="primary" disabled={busy || !site.data || missing.length > 0} onClick={() => void save(true)}>
            {missing.length ? `Còn thiếu ${missing.length} mục` : published ? "Cập nhật" : "Đăng lên website"}
          </button>
        </div>
      )}
    </div>
  );
}
