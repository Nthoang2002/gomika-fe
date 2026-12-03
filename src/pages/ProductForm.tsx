import { useState, type FormEvent } from "react";
import { api } from "../api";
import { useSession } from "../session";
import type { Product } from "../types";
import { Alert, BASE, blank, Modal, useAction } from "../ui";

interface VariantRow {
  skuId: string | null;
  codeLocked: boolean;
  skuCode: string;
  optionValues: string[];
  barcode: string;
  salePrice: string;
  weightGrams: string;
  initialCost: string;
}

interface OptionRow {
  name: string;
  values: string;
}

function emptyVariant(optionCount: number): VariantRow {
  return {
    skuId: null,
    codeLocked: false,
    skuCode: "",
    optionValues: Array(optionCount).fill(""),
    barcode: "",
    salePrice: "",
    weightGrams: "",
    initialCost: "",
  };
}

function combinations(lists: string[][]): string[][] {
  return lists.reduce<string[][]>((acc, values) => acc.flatMap((prefix) => values.map((v) => [...prefix, v])), [[]]);
}

const digits = (value: string) => value.replace(/[^\d]/g, "");
const toNumber = (value: string) => (digits(value) === "" ? null : Number(digits(value)));

/** UC-03.1 add or edit a product with up to 3 attributes and its variants (screen 30 · Thêm sản phẩm). */
export function ProductForm({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: string[];
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const { can } = useSession();
  const canCost = can("COST_UPDATE");
  const { message, busy, run } = useAction();
  const [form, setForm] = useState({
    code: product?.code ?? "",
    name: product?.name ?? "",
    category: product?.category ?? "",
    brand: product?.brand ?? "",
    unit: product?.unit ?? "",
    description: product?.description ?? "",
    imageUrl: product?.imageUrl ?? "",
  });
  const [options, setOptions] = useState<OptionRow[]>(
    (product?.optionNames ?? []).map((name, index) => ({
      name,
      values: Array.from(new Set(product!.variants.map((v) => v.optionValues?.[index] ?? ""))).join(", "),
    })),
  );
  const [variants, setVariants] = useState<VariantRow[]>(
    product
      ? product.variants.map((v) => ({
          skuId: v.skuId,
          codeLocked: v.codeLocked,
          skuCode: v.skuCode,
          optionValues: v.optionValues ?? [],
          barcode: v.barcode ?? "",
          salePrice: String(v.salePrice),
          weightGrams: v.weightGrams === null ? "" : String(v.weightGrams),
          initialCost: "",
        }))
      : [emptyVariant(0)],
  );

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm({ ...form, [key]: event.target.value });

  function updateVariant(index: number, patch: Partial<VariantRow>) {
    setVariants(variants.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function setOptionCount(next: OptionRow[]) {
    setOptions(next);
    setVariants(
      variants.map((row) => ({
        ...row,
        optionValues: next.map((_, i) => row.optionValues[i] ?? ""),
      })),
    );
  }

  /** Builds one variant row per combination of the option values that is not there yet. */
  function generate() {
    const lists = options.map((o) =>
      o.values
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    );
    if (lists.length === 0 || lists.some((l) => l.length === 0)) return;
    const key = (values: string[]) => values.map((v) => v.toLowerCase()).join("|");
    const kept = variants.filter((row) => row.skuId || row.optionValues.some(Boolean) || row.skuCode);
    const existing = new Set(kept.map((row) => key(row.optionValues)));
    const base = form.code.trim() || "SKU";
    const added = combinations(lists)
      .filter((combo) => !existing.has(key(combo)))
      .map((combo) => ({
        ...emptyVariant(combo.length),
        optionValues: combo,
        skuCode: [base, ...combo.map((v) => v.normalize("NFD").replace(/[^\w]/g, "").toUpperCase().slice(0, 4))].join("-"),
        salePrice: kept[0]?.salePrice ?? "",
      }));
    setVariants([...kept, ...added]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = {
      code: form.code.trim(),
      name: form.name.trim(),
      category: blank(form.category),
      brand: blank(form.brand),
      unit: blank(form.unit),
      description: blank(form.description),
      imageUrl: blank(form.imageUrl),
      optionNames: options.map((o) => o.name.trim()),
      variants: variants.map((row) => ({
        skuId: row.skuId,
        skuCode: row.skuCode.trim(),
        optionValues: row.optionValues.map((v) => v.trim()),
        barcode: blank(row.barcode),
        salePrice: toNumber(row.salePrice) ?? 0,
        weightGrams: toNumber(row.weightGrams),
        imageUrl: null,
        initialCost: row.skuId || !canCost ? null : toNumber(row.initialCost),
      })),
    };
    let saved: Product | null = null;
    const ok = await run(async () => {
      saved = product
        ? await api.put<Product>(`${BASE}/products/${product.productId}`, body)
        : await api.post<Product>(`${BASE}/products`, body);
    });
    if (ok && saved) onSaved(saved);
  }

  return (
    <Modal
      title={product ? `Sửa sản phẩm ${product.code}` : "Thêm sản phẩm"}
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" form="product-form" disabled={busy}>
            {product ? "Lưu thay đổi" : "Lưu sản phẩm"}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit}>
        <Alert message={message} />
        <div className="product-form-panels">
          <div className="card product-form-description">
            <div className="form-grid">
                <label>
                  <span>
                    Mã sản phẩm <span className="req">*</span>
                  </span>
                  <input value={form.code} onChange={set("code")} required maxLength={50} placeholder="VD: SH001" />
                </label>
                <label>
                  <span>
                    Tên sản phẩm <span className="req">*</span>
                  </span>
                  <input value={form.name} onChange={set("name")} required maxLength={255} placeholder="VD: Giày chạy bộ Running Pro" />
                </label>
            </div>
            <label>
              Mô tả
              <textarea value={form.description} onChange={set("description")} rows={4} maxLength={5000} placeholder="Nhập mô tả" />
            </label>
            <label>
              Đơn vị tính
              <input value={form.unit} onChange={set("unit")} maxLength={30} placeholder="cái, đôi, hộp…" />
            </label>
          </div>
          <div className="product-form-sidebar">
            <div className="card">
              <label>
                Danh mục
                <input value={form.category} onChange={set("category")} list="category-options" maxLength={100} />
                <datalist id="category-options">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </label>
              <label>
                Thương hiệu
                <input value={form.brand} onChange={set("brand")} maxLength={100} />
              </label>
            </div>
            <div className="card">
              <label>
                Ảnh sản phẩm (URL)
                <input value={form.imageUrl} onChange={set("imageUrl")} maxLength={1000} placeholder="https://…" />
              </label>
            </div>

            <section className="card">
              <div className="card-head">
                <h2>Thuộc tính sản phẩm</h2>
                {options.length < 3 && (
                  <button type="button" className="primary" onClick={() => setOptionCount([...options, { name: "", values: "" }])}>
                    + Thêm thuộc tính
                  </button>
                )}
              </div>
              {options.length === 0 && <p className="hint">Không có thuộc tính: sản phẩm có đúng một SKU.</p>}
              {options.map((option, index) => (
                <div className="product-form-option" key={index}>
                  <input
                    aria-label="Tên thuộc tính"
                    placeholder="Tên (VD: Màu)"
                    value={option.name}
                    required
                    onChange={(e) => setOptions(options.map((o, i) => (i === index ? { ...o, name: e.target.value } : o)))}
                  />
                  <input
                    aria-label="Giá trị thuộc tính"
                    placeholder="Giá trị, cách nhau bởi dấu phẩy (VD: Đỏ, Xanh)"
                    value={option.values}
                    onChange={(e) => setOptions(options.map((o, i) => (i === index ? { ...o, values: e.target.value } : o)))}
                  />
                  {!product && (
                    <button type="button" className="link danger" onClick={() => setOptionCount(options.filter((_, i) => i !== index))}>
                      Xóa
                    </button>
                  )}
                </div>
              ))}
              {options.length > 0 && (
                <button type="button" className="small" onClick={generate}>
                  Tạo biến thể từ thuộc tính
                </button>
              )}
            </section>
          </div>
        </div>

        <section className="card product-form-variants">
          <div className="card-head">
            <h2>Biến thể (SKU)</h2>
            {(options.length > 0 || variants.length === 0) && (
              <button type="button" className="link" onClick={() => setVariants([...variants, emptyVariant(options.length)])}>
                + Thêm dòng
              </button>
            )}
          </div>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  {options.map((o, i) => (
                    <th key={i}>{o.name || `Thuộc tính ${i + 1}`}</th>
                  ))}
                  <th>Mã SKU *</th>
                  <th>Mã vạch</th>
                  <th className="num">Giá bán</th>
                  <th className="num">Cân nặng (g)</th>
                  {canCost && <th className="num">Giá vốn ban đầu</th>}
                  <th />
                </tr>
              </thead>
              <tbody>
                {variants.map((row, index) => (
                  <tr key={index}>
                    {options.map((_, i) => (
                      <td key={i}>
                        <input
                          style={{ width: 100 }}
                          value={row.optionValues[i] ?? ""}
                          required
                          onChange={(e) =>
                            updateVariant(index, {
                              optionValues: row.optionValues.map((v, j) => (j === i ? e.target.value : v)),
                            })
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <input
                        style={{ width: 150 }}
                        value={row.skuCode}
                        required
                        disabled={row.codeLocked}
                        title={row.codeLocked ? "Mã đã khóa vì SKU đã có phát sinh tồn kho" : undefined}
                        onChange={(e) => updateVariant(index, { skuCode: e.target.value })}
                      />
                    </td>
                    <td>
                      <input style={{ width: 130 }} value={row.barcode} onChange={(e) => updateVariant(index, { barcode: e.target.value })} />
                    </td>
                    <td className="num">
                      <input className="money" inputMode="numeric" value={row.salePrice} onChange={(e) => updateVariant(index, { salePrice: digits(e.target.value) })} />
                    </td>
                    <td className="num">
                      <input className="qty" inputMode="numeric" value={row.weightGrams} onChange={(e) => updateVariant(index, { weightGrams: digits(e.target.value) })} />
                    </td>
                    {canCost && (
                      <td className="num">
                        {row.skuId ? (
                          <span className="muted small">Sửa ở chi tiết</span>
                        ) : (
                          <input className="money" inputMode="numeric" value={row.initialCost} onChange={(e) => updateVariant(index, { initialCost: digits(e.target.value) })} />
                        )}
                      </td>
                    )}
                    <td>
                      {!row.skuId && variants.length > 1 && (
                        <button type="button" className="icon" onClick={() => setVariants(variants.filter((_, i) => i !== index))}>
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {product && <p className="hint">Biến thể đã lưu không xóa ở đây; vào chi tiết sản phẩm để ngừng bán hoặc xóa SKU chưa phát sinh dữ liệu.</p>}
        </section>
      </form>
    </Modal>
  );
}
