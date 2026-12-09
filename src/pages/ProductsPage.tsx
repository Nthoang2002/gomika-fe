import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Page, ProductSummary } from "../types";
import { BASE, Empty, money, num, PageHead, Pager, query, StatusPill, useLoad } from "../ui";
import { ProductForm } from "./ProductForm";

/** Screen 29 · Sản phẩm (UC-03.2 product list). */
export function ProductsPage() {
  const { can } = useSession();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "";
  const status = params.get("status") ?? "";
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);

  const list = useLoad(
    () => api.get<Page<ProductSummary>>(`${BASE}/products${query({ q: params.get("q"), category, status, page, size: 30 })}`),
    [params.toString(), page],
  );
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setPage(0);
  }

  const items = list.data?.items ?? [];
  const costView = items.some((p) => p.minCost !== null);
  const stockView = items.some((p) => p.onHand !== null);

  return (
    <div>
      <PageHead title="Sản phẩm">
        {can("PRODUCT_MANAGE") && (
          <>
            <button onClick={() => navigate("/app/products/from-channel")}>Lấy từ kênh</button>
            <button onClick={() => navigate("/app/products/import")}>Nhập Excel</button>
            <button className="primary" onClick={() => setAdding(true)}>
              + Thêm sản phẩm
            </button>
          </>
        )}
      </PageHead>
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush product-list striped-list">
        <form
          className="toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            filter("q", q.trim());
          }}
        >
          <input className="search" placeholder="Tìm tên, mã sản phẩm hoặc SKU nội bộ" value={q} onChange={(e) => setQ(e.target.value)} />
          <select value={category} onChange={(e) => filter("category", e.target.value)}>
            <option value="">Mọi danh mục</option>
            {(categories.data ?? []).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => filter("status", e.target.value)}>
            <option value="">Mọi trạng thái</option>
            <option value="ACTIVE">Đang bán</option>
            <option value="INACTIVE">Ngừng bán</option>
          </select>
        </form>
        {list.data && list.data.items.length === 0 ? (
          <Empty>Chưa có sản phẩm nào khớp bộ lọc.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Sản phẩm</th>
                <th>Mã sản phẩm</th>
                <th>Danh mục</th>
                <th>Mẫu mã</th>
                <th className="num">Giá bán</th>
                {costView && <th className="num">Giá vốn</th>}
                {stockView && (
                  <>
                    <th className="num">Tồn kho</th>
                    <th className="num">Đang giữ</th>
                    <th className="num">Có thể bán</th>
                  </>
                )}
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(list.data?.items ?? []).map((p, index) => (
                <tr key={p.productId} className="clickable" onClick={() => navigate(`/app/products/${p.productId}`)}>
                  <td className="muted">{page * 30 + index + 1}</td>
                  <td>
                    <div className="cell-main">
                      {p.imageUrl ? <img className="thumb" src={p.imageUrl} alt="" /> : <span className="thumb">{p.name.slice(0, 2).toUpperCase()}</span>}
                      <div>
                        <div className="strong">{p.name}</div>
                        {p.brand && <div className="sub">{p.brand}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="mono">{p.code}</td>
                  <td>{p.category ?? <span className="muted">—</span>}</td>
                  <td className="green-text">+ {p.variantCount} mẫu mã</td>
                  <td className="num">
                    {p.minSalePrice === p.maxSalePrice ? money(p.minSalePrice) : `${money(p.minSalePrice)} – ${money(p.maxSalePrice)}`}
                  </td>
                  {costView && (
                    <td className="num">
                      {p.minCost === null ? <span className="muted">—</span> : p.minCost === p.maxCost ? money(p.minCost) : `${money(p.minCost)} – ${money(p.maxCost)}`}
                    </td>
                  )}
                  {stockView && (
                    <>
                      <td className="num">{num(p.onHand ?? 0)}</td>
                      <td className="num">{num(p.reserved ?? 0)}</td>
                      <td className="num strong">{num((p.onHand ?? 0) - (p.reserved ?? 0))}</td>
                    </>
                  )}
                  <td>
                    <StatusPill status={p.status} />
                  </td>
                  <td className="actions">
                    <button className="link">{can("PRODUCT_MANAGE") ? "Sửa" : "Xem"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(list.data?.items.length ?? 0) > 0 && (
          <div className="list-foot">
            {num(list.data?.totalItems ?? 0)} sản phẩm · {num((list.data?.items ?? []).reduce((s, p) => s + p.variantCount, 0))} SKU
            {(list.data?.totalPages ?? 1) > 1 && " (trang này)"}
          </div>
        )}
        {(list.data?.totalPages ?? 1) > 1 && <Pager page={list.data} onPage={setPage} />}
      </section>
      {adding && (
        <ProductForm
          product={null}
          categories={categories.data ?? []}
          onClose={() => setAdding(false)}
          onSaved={(product) => navigate(`/app/products/${product.productId}`)}
        />
      )}
    </div>
  );
}

/** Screen 36 · Danh mục: categories come from the products that use them. */
export function CategoriesPage() {
  const navigate = useNavigate();
  const categories = useLoad(() => api.get<string[]>(`${BASE}/products/categories`), []);
  return (
    <div>
      <PageHead title="Danh mục" sub="Danh mục được tạo khi bạn gán cho sản phẩm; chọn một danh mục để xem sản phẩm." />
      {categories.error && <div className="alert error">{categories.error}</div>}
      <section className="card flush striped-list">
        {categories.data && categories.data.length === 0 ? (
          <Empty>Chưa có danh mục. Nhập danh mục khi thêm hoặc sửa sản phẩm.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>STT</th>
                <th>Danh mục</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(categories.data ?? []).map((c, index) => (
                <tr key={c} className="clickable" onClick={() => navigate(`/app/products?category=${encodeURIComponent(c)}`)}>
                  <td className="muted">{index + 1}</td>
                  <td className="strong">{c}</td>
                  <td className="actions">
                    <button className="link">Xem sản phẩm</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
