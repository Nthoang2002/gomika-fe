import { useState } from "react";
import { Link } from "react-router-dom";
import type { ChannelType, Sku } from "../types";
import { Badge, ChannelBadge, comingSoon, Empty, Modal, PageHead, PreviewBanner, Segmented, SkuPicker } from "../ui";

/**
 * Screens 40–43 · Liên kết sản phẩm. Channel SKUs only exist once Shopee/TikTok/Website sync runs, so the
 * list is empty for now. "Xem dữ liệu minh họa" shows clearly labelled sample rows so the matching flow
 * can be reviewed; nothing in that mode is saved.
 */
interface ChannelSku {
  id: string;
  name: string;
  variant: string;
  channel: ChannelType;
  shop: string;
  skuId: string;
  sellerSku: string | null;
  linkedSku: string | null;
  waitingLines: number;
  reason: string | null;
}

const SAMPLE: ChannelSku[] = [
  { id: "1", name: "Áo DryFit", variant: "Trắng, M", channel: "SHOPEE", shop: "DevSport Official", skuId: "22841935720", sellerSku: "AP003-WHM", linkedSku: null, waitingLines: 0, reason: "Chưa chạy tự ghép" },
  { id: "2", name: "Bình nước thể thao 500ml", variant: "—", channel: "SHOPEE", shop: "DevSport Official", skuId: "22841936001", sellerSku: "BT020-500", linkedSku: null, waitingLines: 0, reason: "Không trùng SKU nội bộ" },
  { id: "3", name: "Running Pro", variant: "Đen, 41", channel: "TIKTOK_SHOP", shop: "DevSport", skuId: "1729384799002", sellerSku: null, linkedSku: null, waitingLines: 2, reason: "Thiếu Seller SKU" },
  { id: "4", name: "Thảm tập yoga 6mm", variant: "Tím", channel: "WEBSITE", shop: "Website DevSport", skuId: "DSA-1018", sellerSku: "GL-YOGA-01", linkedSku: null, waitingLines: 0, reason: "Không trùng SKU nội bộ" },
  { id: "5", name: "Vợt cầu lông Power 900", variant: "Xanh Navy, 4U", channel: "SHOPEE", shop: "DevSport Official", skuId: "22841935501", sellerSku: "RK900-BL4U", linkedSku: "RK900-BL4U", waitingLines: 0, reason: null },
  { id: "6", name: "Giày Running Pro", variant: "Đỏ, 42", channel: "SHOPEE", shop: "DevSport Official", skuId: "22841935611", sellerSku: "SH001-RD42", linkedSku: "SH001-RD42", waitingLines: 0, reason: null },
];

type Tab = "unlinked" | "linked" | "all";

export function ProductLinkPage() {
  const [demo, setDemo] = useState(false);
  const [tab, setTab] = useState<Tab>("unlinked");
  const [q, setQ] = useState("");
  const [linking, setLinking] = useState<ChannelSku | null>(null);
  const [unlinking, setUnlinking] = useState<ChannelSku | null>(null);
  const [bulk, setBulk] = useState(false);

  const rows = demo ? SAMPLE : [];
  const byTab = (r: ChannelSku) => (tab === "all" ? true : tab === "linked" ? !!r.linkedSku : !r.linkedSku);
  const text = q.trim().toLowerCase();
  const list = rows.filter((r) => byTab(r) && (!text || [r.name, r.skuId, r.sellerSku ?? ""].some((v) => v.toLowerCase().includes(text))));

  return (
    <div>
      <PageHead title="Liên kết sản phẩm" sub="Ghép SKU trên sàn với SKU nội bộ để trừ tồn đúng và đồng bộ tồn, giá.">
        <button onClick={() => setBulk(true)}>Liên kết hàng loạt bằng Excel</button>
      </PageHead>
      {demo ? (
        <div className="preview-banner">
          <b>Dữ liệu minh họa</b> · Các dòng dưới đây là ví dụ để xem luồng ghép SKU, không phải dữ liệu của shop và không được lưu.{" "}
          <button className="link" onClick={() => setDemo(false)}>
            Tắt minh họa
          </button>
        </div>
      ) : (
        <PreviewBanner>SKU trên sàn xuất hiện ở đây sau khi kết nối và đồng bộ sản phẩm Shopee, TikTok Shop hoặc Website.</PreviewBanner>
      )}
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "unlinked", label: "Chưa ghép", count: rows.filter((r) => !r.linkedSku).length },
          { key: "linked", label: "Đã ghép", count: rows.filter((r) => r.linkedSku).length },
          { key: "all", label: "Tất cả", count: rows.length },
        ]}
      />
      <section className="card flush striped-list" style={{ marginTop: 16 }}>
        <div className="toolbar">
          <input className="grow" value={q} placeholder="Tìm SKU kênh, SKU ID, tên sản phẩm" aria-label="Tìm SKU kênh" onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Kênh bán" defaultValue="">
            <option value="">Mọi kênh bán</option>
            <option>Shopee</option>
            <option>TikTok Shop</option>
            <option>Website</option>
          </select>
          <select aria-label="Lý do chưa ghép" defaultValue="">
            <option value="">Mọi lý do chưa ghép</option>
            <option>Chưa chạy tự ghép</option>
            <option>Không trùng SKU nội bộ</option>
            <option>Thiếu Seller SKU</option>
          </select>
        </div>
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th>Sản phẩm trên kênh</th>
              <th>Phân loại</th>
              <th>Kênh bán</th>
              <th>SKU ID</th>
              <th>Seller SKU</th>
              <th>SKU nội bộ</th>
              <th className="num">Dòng đơn chờ</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((r, index) => (
              <tr key={r.id}>
                <td className="muted">{index + 1}</td>
                <td>
                  <div className="strong">{r.name}</div>
                  <div className="sub">{r.shop}</div>
                </td>
                <td>{r.variant}</td>
                <td>
                  <ChannelBadge type={r.channel} />
                </td>
                <td className="mono">{r.skuId}</td>
                <td className="mono">{r.sellerSku ?? <span className="muted">Trống</span>}</td>
                <td className="mono">{r.linkedSku ?? <span className="muted">Chưa liên kết</span>}</td>
                <td className="num">{r.waitingLines}</td>
                <td>
                  {r.linkedSku ? (
                    <Badge tone="green">Đã ghép</Badge>
                  ) : (
                    <>
                      <Badge tone="amber">Chưa ghép</Badge>
                      <div className="sub">{r.reason}</div>
                    </>
                  )}
                </td>
                <td className="actions">
                  {r.linkedSku ? (
                    <button className="link danger" onClick={() => setUnlinking(r)}>
                      Hủy ghép
                    </button>
                  ) : (
                    <button className="primary" onClick={() => setLinking(r)}>
                      Ghép SKU
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && (
          <Empty>
            {demo ? (
              "Không có SKU phù hợp."
            ) : (
              <>
                Chưa có SKU kênh nào. <Link to="/app/channels/connect">Kết nối kênh</Link> để bắt đầu, hoặc{" "}
                <button className="link" onClick={() => setDemo(true)}>
                  xem dữ liệu minh họa
                </button>
                .
              </>
            )}
          </Empty>
        )}
        <div className="table-foot">{list.length} SKU kênh</div>
      </section>

      {linking && <LinkSkuModal row={linking} onClose={() => setLinking(null)} />}
      {unlinking && (
        <Modal
          title={`Hủy ghép ${unlinking.sellerSku ?? unlinking.skuId}?`}
          onClose={() => setUnlinking(null)}
          footer={
            <>
              <button onClick={() => setUnlinking(null)}>Hủy</button>
              <button
                className="danger-solid"
                onClick={() => {
                  comingSoon("Hủy ghép SKU");
                  setUnlinking(null);
                }}
              >
                Hủy ghép
              </button>
            </>
          }
        >
          <p className="muted">Đang ghép với {unlinking.linkedSku}.</p>
          <div className="warn-box">Đơn mới chứa SKU này sẽ vào "Cần xử lý" cho tới khi được ghép lại. Đơn và biến động kho đã ghi nhận giữ nguyên.</div>
        </Modal>
      )}
      {bulk && (
        <Modal
          title="Liên kết sản phẩm hàng loạt bằng Excel"
          onClose={() => setBulk(false)}
          footer={
            <>
              <button onClick={() => setBulk(false)}>Hủy</button>
              <button
                className="primary"
                onClick={() => {
                  comingSoon("Liên kết hàng loạt bằng Excel");
                  setBulk(false);
                }}
              >
                Chọn file và bắt đầu
              </button>
            </>
          }
        >
          <p className="muted">File gồm 3 cột: mã sản phẩm trên sàn, mã SKU, mã sản phẩm trên Gomika. Cần "Đồng bộ SP" từ kênh về trước khi liên kết.</p>
        </Modal>
      )}
    </div>
  );
}

/** Screen 41 · Ghép SKU kênh với SKU nội bộ. The SKU search is real; saving the link is not built yet. */
function LinkSkuModal({ row, onClose }: { row: ChannelSku; onClose: () => void }) {
  const [picked, setPicked] = useState<Sku | null>(null);
  return (
    <Modal
      title="Ghép SKU kênh với SKU nội bộ"
      onClose={onClose}
      wide
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button
            className="primary"
            disabled={!picked}
            onClick={() => {
              comingSoon("Ghép SKU");
              onClose();
            }}
          >
            Chọn SKU đích
          </button>
        </>
      }
    >
      <div className="link-facts">
        <div>
          <span>Kênh · shop</span>
          <strong>{row.shop}</strong>
        </div>
        <div>
          <span>SKU trên kênh (Seller SKU)</span>
          <strong>{row.sellerSku ?? "Trống"}</strong>
        </div>
        <div>
          <span>SKU ID của sàn</span>
          <strong>{row.skuId}</strong>
        </div>
        <div>
          <span>Tên · phân loại trên kênh</span>
          <strong>
            {row.name} · {row.variant}
          </strong>
        </div>
      </div>
      <div className="link-picker">
        <SkuPicker placeholder="Tìm SKU nội bộ, tên sản phẩm hoặc mã vạch" onPick={setPicked} />
      </div>
      {picked && (
        <div className="info-row">
          <span>SKU đích</span>
          <span>
            {picked.skuCode} · {picked.name}
          </span>
        </div>
      )}
    </Modal>
  );
}
