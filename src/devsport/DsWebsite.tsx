import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Page, StockPage } from "../types";
import { BASE, comingSoon, num, query, useLoad } from "../ui";
import { loadAllProducts } from "./DsProducts";
import { DS, Head, Icon, Loading, LockedTable, Pill, slugify, Soon, Stat, Thumb, useWebsite } from "./kit";

interface PublicationRow {
  productId: string;
  productCode: string;
  productName: string;
  productStatus: string;
  slug: string;
  status: "DRAFT" | "PUBLISHED";
  title: string | null;
  shortDescription: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  visible: boolean;
}

async function loadPublications() {
  const items: PublicationRow[] = [];
  let page = 0;
  let totalPages = 1;
  do {
    const batch = await api.get<Page<PublicationRow>>(`${BASE}/website/products${query({ page, size: 200 })}`);
    items.push(...batch.items);
    totalPages = batch.totalPages;
    page += 1;
  } while (page < totalPages && page < 10);
  return items;
}

/** 11 · Banner trang chủ — no banner storage in Gomika yet. */
export function DsBanners() {
  return (
    <div>
      <Head crumbs={[{ label: "Banner trang chủ" }]} title="Banner trang chủ" sub="Ảnh lớn đầu trang bán hàng. Banner hiển thị theo thứ tự và chỉ trong thời gian đã đặt.">
        <button type="button" className="primary" onClick={() => comingSoon("Thêm banner")}>
          + Thêm banner
        </button>
      </Head>
      <Soon>Quản lý banner trang chủ đang được xây dựng. Khi có, banner thêm ở đây sẽ hiện trên website theo lịch bạn đặt.</Soon>
      <div className="ds-stats">
        <Stat icon="image" tone="green" label="Đang hiển thị" value="—" />
        <Stat icon="clock" label="Sắp hiển thị" value="—" />
        <Stat icon="lock" tone="gray" label="Đã tắt" value="—" />
      </div>
      <section className="ds-card flush">
        <LockedTable columns={["STT", "Banner", "Link khi bấm", "Thời gian hiển thị", "Trạng thái", "Thao tác"]} text="Chưa có dữ liệu banner." />
      </section>
    </div>
  );
}

/** 12 · Danh mục nổi bật — real categories; choosing which ones show on the home page is not stored yet. */
export function DsFeaturedCategories() {
  const products = useLoad(loadAllProducts, []);
  const rows = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products.data ?? []) if (p.category && p.status === "ACTIVE") map.set(p.category, (map.get(p.category) ?? 0) + 1);
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [products.data]);
  return (
    <div>
      <Head crumbs={[{ label: "Danh mục nổi bật" }]} title="Danh mục nổi bật" sub="Tối đa 5 danh mục hiện ở trang chủ. Chọn từ danh mục đang hoạt động.">
        <button type="button" className="primary" onClick={() => comingSoon("Thêm danh mục nổi bật")}>
          + Thêm danh mục nổi bật
        </button>
      </Head>
      <Soon>Chọn danh mục và ảnh hiện ở trang chủ sắp ra mắt. Bảng dưới là các danh mục đang có sản phẩm bán trong Gomika để bạn chuẩn bị.</Soon>
      <section className="ds-card flush">
        {products.loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <div className="ds-empty">Chưa có danh mục nào có sản phẩm đang bán.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Danh mục</th>
                  <th>Ảnh trang chủ</th>
                  <th className="num">Số sản phẩm</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([name, count], i) => (
                  <tr key={name}>
                    <td className="stt">{i + 1}</td>
                    <td>
                      <span className="strong">{name}</span>
                      <div className="sub">/danh-muc/{slugify(name)}</div>
                    </td>
                    <td className="muted">Chưa có ảnh</td>
                    <td className="num">{count}</td>
                    <td>
                      <Pill>Chưa chọn</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/** 13 · Flash Sale — sale prices and time windows need backend support. */
export function DsFlashSale() {
  return (
    <div>
      <Head
        crumbs={[{ label: "Flash Sale" }]}
        title="Flash Sale"
        sub="Số lượng sale không vượt tồn có thể bán của Gomika. Hết giờ hoặc hết số lượng, sản phẩm tự về giá thường."
      >
        <button type="button" className="primary" onClick={() => comingSoon("Tạo Flash Sale")}>
          + Tạo Flash Sale
        </button>
      </Head>
      <Soon>Flash Sale đang được xây dựng: giá sale theo khung giờ, giới hạn số lượng và đếm đã bán. Hiện website bán theo giá bán trong Gomika.</Soon>
      <div className="ds-stats">
        <Stat icon="bolt" tone="green" label="Đang chạy" value="—" />
        <Stat icon="clock" label="Sắp diễn ra" value="—" />
        <Stat icon="tag" tone="amber" label="SKU đang sale" value="—" />
      </div>
      <section className="ds-card flush">
        <LockedTable columns={["STT", "Chương trình", "Thời gian", "SKU", "Giá sale", "Đã bán / SL", "Trạng thái", "Thao tác"]} text="Chưa có chương trình Flash Sale." />
      </section>
    </div>
  );
}

/** 14 · Sản phẩm bán chạy — ranked by units sold in the last 7 days (Gomika stock), per product. */
export function DsBestSellers() {
  const site = useWebsite();
  const ready = !site.loading;
  const warehouseId = site.data?.warehouseId ?? "";
  const stock = useLoad(
    () => (ready ? api.get<StockPage>(`${BASE}/inventory/stock${query({ warehouseId, status: "ACTIVE", size: 200 })}`) : Promise.resolve(null)),
    [ready, warehouseId],
  );
  const pubs = useLoad(() => (ready && site.data ? loadPublications() : Promise.resolve([] as PublicationRow[])), [ready, site.data?.websiteId]);
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; image: string | null; sold: number; available: number }>();
    for (const r of stock.data?.items ?? []) {
      if (!r.productId) continue;
      const row = map.get(r.productId) ?? { id: r.productId, name: r.productName ?? r.name, image: r.imageUrl, sold: 0, available: 0 };
      row.sold += r.soldLast7Days;
      row.available += r.available;
      map.set(r.productId, row);
    }
    return Array.from(map.values())
      .filter((r) => r.sold > 0)
      .sort((a, b) => b.sold - a.sold);
  }, [stock.data]);
  const byProduct = new Map((pubs.data ?? []).map((p) => [p.productId, p]));
  const shown = rows.filter((r) => !q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 50);

  return (
    <div>
      <Head
        crumbs={[{ label: "Sản phẩm bán chạy" }]}
        title="Sản phẩm bán chạy"
        sub="Tự sắp theo số lượng bán 7 ngày gần nhất (mọi kênh, theo Gomika). Ghim để luôn hiện đầu sắp ra mắt."
      >
        <button type="button" className="primary" onClick={() => comingSoon("Ghim sản phẩm")}>
          + Ghim sản phẩm
        </button>
      </Head>
      <section className="ds-card flush">
        <div className="ds-toolbar">
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" />
        </div>
        {stock.error && <div className="ds-alert error" style={{ margin: 16 }}>{stock.error}</div>}
        {!stock.data ? (
          <Loading />
        ) : shown.length === 0 ? (
          <div className="ds-empty">Chưa có sản phẩm bán ra trong 7 ngày qua.</div>
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Sản phẩm</th>
                  <th className="num">Đã bán 7 ngày</th>
                  <th className="num">Có thể bán</th>
                  <th>Hiển thị</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => {
                  const pub = byProduct.get(r.id);
                  return (
                    <tr key={r.id}>
                      <td className="stt">{i + 1}</td>
                      <td>
                        <div className="ds-prod">
                          <Thumb src={r.image} />
                          <Link className="strong" to={`${DS}/products/${r.id}`}>
                            {r.name}
                          </Link>
                        </div>
                      </td>
                      <td className="num strong">{num(r.sold)}</td>
                      <td className="num">{num(r.available)}</td>
                      <td>
                        {!pub || pub.status !== "PUBLISHED" ? (
                          <Pill>Chưa đăng web</Pill>
                        ) : r.available <= 0 ? (
                          <Pill tone="amber">Ẩn · hết hàng</Pill>
                        ) : pub.visible ? (
                          <Pill tone="green">Tự động</Pill>
                        ) : (
                          <Pill tone="amber">Đang ẩn</Pill>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="ds-foot">
          <span>{shown.length} sản phẩm</span>
        </div>
      </section>
    </div>
  );
}

/** 15 · Bài viết & tin tức — no article storage yet. */
export function DsPosts() {
  return (
    <div>
      <Head crumbs={[{ label: "Bài viết & tin tức" }]} title="Bài viết & tin tức" sub="Bài viết hiển thị ở mục Tin tức và cuối trang chủ.">
        <button type="button" className="primary" onClick={() => comingSoon("Viết bài mới")}>
          + Viết bài mới
        </button>
      </Head>
      <Soon>Soạn, hẹn giờ và đăng bài viết sắp ra mắt.</Soon>
      <div className="ds-stats">
        <Stat icon="file" tone="green" label="Đã đăng" value="—" />
        <Stat icon="edit" tone="gray" label="Bản nháp" value="—" />
        <Stat icon="clock" label="Hẹn giờ" value="—" />
      </div>
      <section className="ds-card flush">
        <LockedTable columns={["STT", "Tiêu đề", "Chuyên mục", "Tác giả", "Ngày đăng", "Trạng thái", "Thao tác"]} text="Chưa có bài viết." />
      </section>
    </div>
  );
}

type SeoState = "full" | "partial" | "default";
const SEO_PILL: Record<SeoState, ReactNode> = {
  full: <Pill tone="green">Đầy đủ</Pill>,
  partial: <Pill tone="amber">Thiếu mô tả</Pill>,
  default: <Pill>Dùng mặc định</Pill>,
};

function seoState(p: PublicationRow): SeoState {
  if (p.seoTitle && p.seoDescription) return "full";
  if (p.seoTitle || p.seoDescription) return "partial";
  return "default";
}

/** 16 · SEO — SEO title and description of every product on the website (real), home/category pages coming soon. */
export function DsSeo() {
  const site = useWebsite();
  const pubs = useLoad(() => (site.data ? loadPublications() : Promise.resolve(null)), [site.data?.websiteId]);
  const [q, setQ] = useState("");
  const [state, setState] = useState<"" | SeoState>("");
  const rows = (pubs.data ?? []).filter(
    (p) =>
      (!state || seoState(p) === state) &&
      (!q.trim() || [p.title, p.productName, p.slug].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase()))),
  );
  return (
    <div>
      <Head crumbs={[{ label: "SEO" }]} title="SEO" sub="Tiêu đề và mô tả hiển thị trên Google. Sản phẩm chưa điền sẽ tự dùng tên và mô tả ngắn." />
      {!site.loading && !site.data && (
        <div className="ds-alert warn">
          Cửa hàng chưa tạo website. Tạo ở <Link to={`${DS}/settings`}>Cài đặt</Link>.
        </div>
      )}
      <section className="ds-card flush">
        <div className="ds-toolbar">
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trang…" aria-label="Tìm trang" />
          <select value={state} onChange={(e) => setState(e.target.value as "" | SeoState)} aria-label="Tình trạng">
            <option value="">Tất cả tình trạng</option>
            <option value="full">Đầy đủ</option>
            <option value="partial">Thiếu mô tả</option>
            <option value="default">Dùng mặc định</option>
          </select>
        </div>
        {site.data && pubs.loading ? (
          <Loading />
        ) : (
          <div className="ds-table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="stt">STT</th>
                  <th>Trang</th>
                  <th>Đường dẫn</th>
                  <th>Tiêu đề SEO</th>
                  <th>Mô tả SEO</th>
                  <th>Tình trạng</th>
                  <th className="num">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {!q && !state && (
                  <tr>
                    <td className="stt">—</td>
                    <td className="strong">Trang chủ, danh mục, tin tức</td>
                    <td className="muted">/</td>
                    <td className="muted" colSpan={2}>
                      <Icon name="lock" size={14} /> Sửa SEO cho trang chủ và trang danh mục sắp ra mắt.
                    </td>
                    <td>
                      <Pill>Dùng mặc định</Pill>
                    </td>
                    <td />
                  </tr>
                )}
                {rows.map((p, i) => (
                  <tr key={p.productId}>
                    <td className="stt">{i + 1}</td>
                    <td>
                      <span className="strong">Sản phẩm · {p.title ?? p.productName}</span>
                      <div className="sub">{p.status === "PUBLISHED" ? "Đã đăng" : "Bản nháp"}</div>
                    </td>
                    <td className="muted">/san-pham/{p.slug}</td>
                    <td style={{ maxWidth: 260 }}>{p.seoTitle ?? <span className="muted">—</span>}</td>
                    <td style={{ maxWidth: 320 }}>{p.seoDescription ?? <span className="muted">—</span>}</td>
                    <td>{SEO_PILL[seoState(p)]}</td>
                    <td className="num">
                      <Link to={`${DS}/products/${p.productId}/publish`} aria-label={`Sửa SEO ${p.productName}`} title="Sửa">
                        <Icon name="edit" size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {site.data && rows.length === 0 && <div className="ds-empty">Chưa có sản phẩm nào trên website phù hợp.</div>}
          </div>
        )}
        <div className="ds-foot">
          <span>{rows.length} sản phẩm trên website</span>
        </div>
      </section>
    </div>
  );
}
