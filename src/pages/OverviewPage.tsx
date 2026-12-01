import { useEffect, useState } from "react";
import { api, type ChannelAccount, type Warehouse } from "../api";
import { errorMessage, useSession } from "../session";

const CHANNEL_LABELS: Record<string, string> = {
  DIRECT: "Bán trực tiếp",
  SHOPEE: "Shopee",
  TIKTOK_SHOP: "TikTok Shop",
  WEBSITE: "Website",
  FACEBOOK_PAGE: "Page Facebook",
  ZALO: "Zalo",
  FILE_IMPORT: "Nhập file",
};

/** "Bắt đầu" screen of UC-01.2 plus the seeded warehouse and channel. */
export function OverviewPage() {
  const { business, can } = useSession();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [channels, setChannels] = useState<ChannelAccount[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        if (can("STOCK_VIEW")) setWarehouses(await api.get<Warehouse[]>("/api/current-business/warehouses"));
        if (can("CHANNEL_VIEW")) setChannels(await api.get<ChannelAccount[]>("/api/current-business/channel-accounts"));
      } catch (e) {
        setError(errorMessage(e));
      }
    })();
  }, [can]);

  return (
    <div>
      <h1>Bắt đầu với {business?.name}</h1>
      {error && <div className="alert error">{error}</div>}
      <section className="card">
        <h2>3 bước gợi ý</h2>
        <ol className="steps">
          <li>
            <strong>Kết nối kênh bán</strong> – Shopee, TikTok Shop, Website <span className="badge">Giai đoạn 4</span>
          </li>
          <li>
            <strong>Ghép SKU</strong> <span className="badge">Giai đoạn 2</span>
          </li>
          <li>
            <strong>Khai báo tồn đầu kỳ</strong> <span className="badge">Giai đoạn 2</span>
          </li>
        </ol>
      </section>
      <div className="two-col">
        <section className="card">
          <h2>Kho</h2>
          {warehouses.map((w) => (
            <div key={w.warehouseId} className="list-row">
              <span>
                {w.name} {w.isDefault && <span className="badge">Mặc định</span>}
              </span>
              <span className="muted small">{w.address ?? "Chưa có địa chỉ"}</span>
            </div>
          ))}
        </section>
        <section className="card">
          <h2>Kênh bán</h2>
          {channels.map((c) => (
            <div key={c.channelAccountId} className="list-row">
              <span>{c.name}</span>
              <span className="muted small">{CHANNEL_LABELS[c.channelType] ?? c.channelType}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
