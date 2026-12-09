import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import type { Channel } from "../types";
import { BASE, CHANNEL_LABELS, Chips, comingSoon, downloadCsv, Empty, PageHead, PreviewBanner, useLoad } from "../ui";

const IMPORT_STEPS = ["Chọn file", "Xem trước", "Hoàn tất"];
const TEMPLATE_HEADER = ["Mã sản phẩm", "Tên sản phẩm", "Danh mục", "Thuộc tính 1", "Giá trị 1", "Thuộc tính 2", "Giá trị 2", "SKU", "Barcode", "Giá bán", "Giá vốn", "Cân nặng (g)"];
const TEMPLATE_ROW = ["AP003", "Áo DryFit", "Áo thể thao", "Màu", "Trắng", "Size", "M", "AP003-WHM", "", 450000, 210000, 200];

type Mode = "create" | "upsert";

/** Screen 31 · Nhập Excel sản phẩm. The template is real; reading the file is still being built. */
export function ProductImportPage() {
  const [mode, setMode] = useState<Mode>("create");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  function pick(files: FileList | null) {
    const f = files?.[0];
    if (f) setFile(f);
  }

  return (
    <div>
      <PageHead title="Nhập sản phẩm bằng Excel" sub={<Link to="/app/products">← Sản phẩm</Link>} />
      <PreviewBanner>Đọc file và xem trước đang phát triển. Bạn đã có thể tải file mẫu để chuẩn bị dữ liệu.</PreviewBanner>
      <section className="card">
        <ol className="connect-steps">
          {IMPORT_STEPS.map((label, index) => (
            <li key={label} className={index === 0 ? "active" : ""}>
              <span className="dot">{index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
        <Chips
          value={mode}
          onChange={setMode}
          items={[
            { key: "create", label: "Chỉ tạo mới" },
            { key: "upsert", label: "Tạo mới và cập nhật" },
          ]}
        />
        <p className="hint">
          {mode === "create" ? "Dòng có SKU đã tồn tại sẽ bị bỏ qua." : "Dòng có SKU đã tồn tại sẽ cập nhật tên, giá bán và barcode."}
        </p>
        <div
          className={`dropzone ${dragging ? "over" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files);
          }}
        >
          <strong>{file ? file.name : "Kéo thả file .xlsx hoặc .csv vào đây"}</strong>
          <span className="hint">{file ? `${Math.max(1, Math.round(file.size / 1024))} KB` : "Tối đa 2.000 dòng, đúng mẫu của Gomika"}</span>
          <div className="row">
            <button type="button" className="primary" onClick={() => input.current?.click()}>
              {file ? "Chọn file khác" : "Chọn file"}
            </button>
            <button type="button" onClick={() => downloadCsv("gomika-mau-san-pham.csv", [TEMPLATE_HEADER, TEMPLATE_ROW])}>
              Tải file mẫu
            </button>
          </div>
          <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" aria-label="Chọn file sản phẩm" onChange={(e) => pick(e.target.files)} />
        </div>
        <div className="row-between connect-foot">
          <button type="button" onClick={() => navigate("/app/products")}>
            Hủy
          </button>
          <button className="primary" disabled={!file} onClick={() => comingSoon("Xem trước file nhập")}>
            Xem trước
          </button>
        </div>
      </section>
    </div>
  );
}

/** Screen 32 · Lấy sản phẩm từ kênh: needs a connected Shopee or TikTok shop. */
export function ChannelProductPullPage() {
  const channels = useLoad(() => api.get<Channel[]>(`${BASE}/channel-accounts`), []);
  const shops = (channels.data ?? []).filter((c) => (c.channelType === "SHOPEE" || c.channelType === "TIKTOK_SHOP") && c.status === "ACTIVE");
  const [q, setQ] = useState("");
  const [shop, setShop] = useState("");

  return (
    <div>
      <PageHead title="Lấy sản phẩm từ kênh" sub={<Link to="/app/products">← Sản phẩm</Link>} />
      <PreviewBanner>Lấy sản phẩm cần gian hàng Shopee hoặc TikTok Shop đã kết nối, phần kết nối đang phát triển.</PreviewBanner>
      <section className="card flush striped-list">
        <div className="toolbar">
          <input className="grow" value={q} placeholder="Tên hoặc SKU trên kênh" aria-label="Tìm sản phẩm trên kênh" onChange={(e) => setQ(e.target.value)} />
          <select value={shop} aria-label="Gian hàng" onChange={(e) => setShop(e.target.value)} disabled={shops.length === 0}>
            {shops.length === 0 && <option value="">Chưa có gian hàng kết nối</option>}
            {shops.map((s) => (
              <option key={s.channelAccountId} value={s.channelAccountId}>
                {CHANNEL_LABELS[s.channelType]} · {s.name}
              </option>
            ))}
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th style={{ width: 40 }} />
              <th>Tên trên kênh</th>
              <th>SKU trên kênh</th>
              <th className="num">Giá trên kênh</th>
              <th>Kết quả khi lấy về</th>
            </tr>
          </thead>
        </table>
        <Empty>
          Chưa có sản phẩm từ kênh. <Link to="/app/channels/connect">Kết nối Shopee hoặc TikTok Shop</Link> để lấy sản phẩm về.
        </Empty>
        <div className="table-foot row-between">
          <span>0 đã chọn</span>
          <button className="primary" disabled>
            Lấy về các dòng đã chọn
          </button>
        </div>
      </section>
    </div>
  );
}
