import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Channel, ChannelType, WarehouseDetail } from "../types";
import {
  Alert,
  Badge,
  BASE,
  CHANNEL_LABELS,
  ChannelBadge,
  Chips,
  comingSoon,
  Empty,
  Modal,
  PageHead,
  PreviewBanner,
  Segmented,
  StatCard,
  useAction,
  useLoad,
} from "../ui";
import { ChannelForm } from "./CustomerChannelIssuePages";

/**
 * Screens 21–28 · Kênh bán. Shopee, TikTok Shop and Website connections wait for partner-app approval, so
 * those flows are drawn but their actions say "tính năng đang phát triển". Declared channels
 * (Facebook Page, Zalo, Bán trực tiếp) are real data.
 */
const MARKETPLACES: ChannelType[] = ["SHOPEE", "TIKTOK_SHOP", "WEBSITE"];
const isMarketplace = (type: ChannelType) => MARKETPLACES.includes(type);

function useChannelData() {
  const { can } = useSession();
  const channels = useLoad(() => api.get<Channel[]>(`${BASE}/channel-accounts`), []);
  const warehouses = useLoad(
    () => (can("STOCK_VIEW") ? api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`) : Promise.resolve([] as WarehouseDetail[])),
    [],
  );
  const warehouseName = (id: string | null) => warehouses.data?.find((w) => w.warehouseId === id)?.name ?? "—";
  return { channels, warehouses, warehouseName };
}

type Filter = "ALL" | "SHOPEE" | "TIKTOK_SHOP" | "WEBSITE" | "OTHER";

/** Screen 21 · Kết nối kênh. */
export function ChannelsPage() {
  const navigate = useNavigate();
  const { can } = useSession();
  const canConnect = can("CHANNEL_CONNECT");
  const { channels, warehouseName } = useChannelData();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [q, setQ] = useState("");
  const all = channels.data ?? [];
  const inFilter = (c: Channel) => (filter === "ALL" ? true : filter === "OTHER" ? !isMarketplace(c.channelType) : c.channelType === filter);
  const list = all.filter((c) => inFilter(c) && c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (f: Filter) => all.filter((c) => (f === "ALL" ? true : f === "OTHER" ? !isMarketplace(c.channelType) : c.channelType === f)).length;

  return (
    <div>
      <PageHead title="Kết nối kênh" sub="Gian hàng và kênh bán mà đơn hàng đổ về Gomika.">
        {canConnect && (
          <button className="primary" onClick={() => navigate("/app/channels/connect")}>
            + Kết nối
          </button>
        )}
      </PageHead>
      <PreviewBanner>Kết nối Shopee, TikTok Shop và Website đang chờ ứng dụng đối tác được duyệt. Facebook Page, Zalo và bán trực tiếp đã dùng được.</PreviewBanner>
      {channels.error && <div className="alert error">{channels.error}</div>}
      <div className="toolbar channel-toolbar">
        <input className="grow" value={q} placeholder="Tìm tên shop, mã shop" aria-label="Tìm kênh" onChange={(e) => setQ(e.target.value)} />
        <Chips
          value={filter}
          onChange={setFilter}
          items={[
            { key: "ALL", label: "Tất cả", count: count("ALL") },
            { key: "SHOPEE", label: "Shopee", count: count("SHOPEE") },
            { key: "TIKTOK_SHOP", label: "TikTok Shop", count: count("TIKTOK_SHOP") },
            { key: "WEBSITE", label: "Website", count: count("WEBSITE") },
            { key: "OTHER", label: "Kênh khác", count: count("OTHER") },
          ]}
        />
      </div>
      <div className="channel-grid">
        {list.map((c) => (
          <article key={c.channelAccountId} className={`channel-card ${c.status !== "ACTIVE" ? "inactive" : ""}`}>
            <header>
              <ChannelBadge type={c.channelType} />
              <strong className="grow">{c.name}</strong>
              {c.status === "ACTIVE" ? <Badge tone="green">{isMarketplace(c.channelType) ? "Đang kết nối" : "Đang dùng"}</Badge> : <Badge tone="red">Đã ngắt</Badge>}
            </header>
            <div className="info-row">
              <span>Kho</span>
              <span>{warehouseName(c.defaultWarehouseId)}</span>
            </div>
            <div className="info-row">
              <span>Cách nhận đơn</span>
              <span>{isMarketplace(c.channelType) ? "Đồng bộ tự động" : "Tạo đơn tay"}</span>
            </div>
            <div className="info-row">
              <span>Đồng bộ gần nhất</span>
              <span className="muted">—</span>
            </div>
            <div className="chip-row">
              <Badge tone="green">Đơn: bật</Badge>
              <Badge>Tồn: tắt</Badge>
              <Badge>Giá: tắt</Badge>
            </div>
            <footer>
              <button onClick={() => navigate(`/app/channels/${c.channelAccountId}`)}>Cấu hình</button>
            </footer>
          </article>
        ))}
        {canConnect && (
          <button type="button" className="channel-card add" onClick={() => navigate("/app/channels/connect")}>
            <span className="plus">+</span>
            Thêm kết nối
          </button>
        )}
      </div>
      {channels.data && list.length === 0 && !canConnect && <Empty>Không có kênh phù hợp.</Empty>}
    </div>
  );
}

type Choice = "SHOPEE" | "TIKTOK_SHOP" | "WEBSITE" | "MANUAL";
const CHOICES: { key: Choice; title: string; text: string; tone: string; ready: boolean }[] = [
  { key: "SHOPEE", title: "Shopee", text: "Kết nối một hoặc nhiều shop Shopee của cùng tài khoản người bán.", tone: "orange", ready: false },
  { key: "TIKTOK_SHOP", title: "TikTok Shop", text: "Kết nối TikTok Shop. Seller SKU có thể trống; khi đó liên kết theo SKU ID.", tone: "dark", ready: false },
  { key: "WEBSITE", title: "Website", text: "Website WooCommerce: nhập khóa REST API thay cho đăng nhập.", tone: "blue", ready: false },
  { key: "MANUAL", title: "Facebook Page · Zalo", text: "Khai báo kênh để ghi nhận đơn tạo tay theo đúng nguồn.", tone: "green", ready: true },
];
const CONNECT_STEPS = ["Chọn kênh", "Cài đặt đồng bộ", "Đăng nhập", "Ủy quyền", "Hoàn tất"];

/** Screen 22 · Thêm kết nối kênh. */
export function ChannelConnectPage() {
  const navigate = useNavigate();
  const { warehouses } = useChannelData();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [declaring, setDeclaring] = useState(false);

  function next() {
    if (!choice) return;
    if (choice === "MANUAL") setDeclaring(true);
    else comingSoon(`Kết nối ${CHOICES.find((c) => c.key === choice)!.title}`);
  }

  return (
    <div>
      <PageHead title="Thêm kết nối" sub={<Link to="/app/channels">← Kết nối kênh</Link>} />
      <section className="card">
        <ol className="connect-steps">
          {CONNECT_STEPS.map((label, index) => (
            <li key={label} className={index === 0 ? "active" : ""}>
              <span className="dot">{index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
        <h3 className="card-title">Bước 1 · Chọn kênh bán</h3>
        <div className="choice-grid" role="radiogroup" aria-label="Chọn kênh bán">
          {CHOICES.map((c) => (
            <button
              type="button"
              role="radio"
              aria-checked={choice === c.key}
              key={c.key}
              className={`choice-card ${choice === c.key ? "selected" : ""}`}
              onClick={() => setChoice(c.key)}
            >
              <span className={`pill ${c.tone}`}>{c.title}</span>
              <span className="choice-text">{c.text}</span>
              {!c.ready && <Badge tone="amber">Chưa mở</Badge>}
            </button>
          ))}
        </div>
        <div className="row-between connect-foot">
          <button onClick={() => navigate("/app/channels")}>Hủy</button>
          <button className="primary" disabled={!choice} onClick={next}>
            Tiếp tục
          </button>
        </div>
      </section>
      {declaring && (
        <ChannelForm
          channel={null}
          warehouses={(warehouses.data ?? []).filter((w) => w.status === "ACTIVE")}
          onClose={() => setDeclaring(false)}
          onSaved={() => navigate("/app/channels")}
        />
      )}
    </div>
  );
}

type DetailTab = "config" | "products" | "log" | "errors";

/** Screens 23–26 · Chi tiết kết nối with the product sync, stock & price push and disconnect dialogs. */
export function ChannelDetailPage() {
  const { channelId } = useParams();
  const { can } = useSession();
  const canConfigure = can("CHANNEL_CONFIGURE");
  const canConnect = can("CHANNEL_CONNECT");
  const canSync = can("CHANNEL_SYNC");
  const { channels, warehouses, warehouseName } = useChannelData();
  const [tab, setTab] = useState<DetailTab>("config");
  const [dialog, setDialog] = useState<"products" | "push" | "disconnect" | "edit" | null>(null);
  const { message, busy, run } = useAction();
  const channel = channels.data?.find((c) => c.channelAccountId === channelId);

  if (channels.error) return <div className="alert error">{channels.error}</div>;
  if (!channels.data) return null;
  if (!channel) return <Empty>Không tìm thấy kênh bán.</Empty>;

  const marketplace = isMarketplace(channel.channelType);
  const editable = canConfigure && !marketplace;
  const activeWarehouses = (warehouses.data ?? []).filter((w) => w.status === "ACTIVE");

  async function save(changes: Partial<Channel>, done: string) {
    const body = { channelType: channel!.channelType, name: channel!.name, defaultWarehouseId: channel!.defaultWarehouseId, status: channel!.status, ...changes };
    const ok = await run(() => api.put(`${BASE}/channel-accounts/${channel!.channelAccountId}`, body), done);
    if (ok) await channels.reload();
    return ok;
  }

  return (
    <div>
      <PageHead title={`${CHANNEL_LABELS[channel.channelType]} · ${channel.name}`} sub={<Link to="/app/channels">← Kết nối kênh</Link>}>
        {channel.channelType !== "DIRECT" && (
          <>
            {canSync && <button onClick={() => setDialog("products")}>Đồng bộ SP</button>}
            {canSync && <button onClick={() => setDialog("push")}>Đồng bộ tồn kho &amp; giá</button>}
            {canConnect && channel.status === "ACTIVE" && (
              <button className="danger" onClick={() => setDialog("disconnect")}>
                Ngắt kết nối
              </button>
            )}
          </>
        )}
        {editable && <button onClick={() => setDialog("edit")}>Sửa</button>}
      </PageHead>
      <Alert message={message} />
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "config", label: "Cấu hình chung" },
          { key: "products", label: "Sản phẩm trên kênh", count: 0 },
          { key: "log", label: "Nhật ký đồng bộ", count: 0 },
          { key: "errors", label: "Lỗi", count: 0 },
        ]}
      />
      <section className="card channel-facts">
        <div>
          <span>Loại kênh</span>
          <strong>{CHANNEL_LABELS[channel.channelType]}</strong>
        </div>
        <div>
          <span>Kho</span>
          <strong>{warehouseName(channel.defaultWarehouseId)}</strong>
        </div>
        <div>
          <span>Đồng bộ gần nhất</span>
          <strong>—</strong>
        </div>
        <div>
          <span>Trạng thái</span>
          <strong>{channel.status === "ACTIVE" ? "Đang dùng" : "Đã ngắt"}</strong>
        </div>
      </section>
      {tab === "config" && (
        <section className="card channel-config">
          <label>
            Kho
            <select
              value={channel.defaultWarehouseId ?? ""}
              disabled={!editable || busy}
              onChange={(e) => void save({ defaultWarehouseId: e.target.value || null }, "Đã đổi kho nhận đơn.")}
            >
              {!channel.defaultWarehouseId && <option value="">Chưa chọn</option>}
              {activeWarehouses.map((w) => (
                <option key={w.warehouseId} value={w.warehouseId}>
                  {w.name}
                </option>
              ))}
            </select>
            <span className="hint">Đơn của kênh sẽ lấy hàng từ kho này; đổi kho chỉ áp dụng cho đơn mới.</span>
          </label>
          {!marketplace && <p className="hint">Kênh này nhận đơn tạo tay, không đồng bộ tự động. Các tùy chọn đồng bộ dưới đây dành cho Shopee, TikTok Shop và Website.</p>}
          <SyncToggle title={`Đồng bộ tồn kho Gomika → ${CHANNEL_LABELS[channel.channelType]}`} hint="Cần liên kết sản phẩm trước." />
          <SyncToggle title={`Đồng bộ giá bán Gomika → ${CHANNEL_LABELS[channel.channelType]}`} hint="Cần liên kết sản phẩm trước." />
          <SyncToggle title={`Đồng bộ đơn hàng ${CHANNEL_LABELS[channel.channelType]} → Gomika`} hint="Tắt thì ngừng nhận đơn mới; đơn đã có vẫn giữ." />
        </section>
      )}
      {tab !== "config" && (
        <section className="card flush">
          <Empty>
            {tab === "products" && "Sản phẩm trên kênh hiện ở đây sau khi đồng bộ sản phẩm."}
            {tab === "log" && "Chưa có lần đồng bộ nào."}
            {tab === "errors" && "Không có lỗi đồng bộ."} Tính năng đang phát triển.
          </Empty>
        </section>
      )}

      {dialog === "products" && (
        <ConfirmDialog
          title={`Đồng bộ sản phẩm từ ${CHANNEL_LABELS[channel.channelType]} · ${channel.name}`}
          action="Đồng bộ"
          onClose={() => setDialog(null)}
          onConfirm={() => {
            comingSoon("Đồng bộ sản phẩm");
            setDialog(null);
          }}
        >
          <CheckOption title="Tạo mới sản phẩm trên Gomika" text="Bật: tạo sản phẩm mới cho SKU không trùng mã nào. Tắt: bỏ qua các sản phẩm đó, liên kết thủ công sau." />
        </ConfirmDialog>
      )}
      {dialog === "push" && (
        <ConfirmDialog
          title={`Đồng bộ tồn kho & giá bán lên ${channel.name}`}
          action="Đồng bộ"
          onClose={() => setDialog(null)}
          onConfirm={() => {
            comingSoon("Đẩy tồn & giá");
            setDialog(null);
          }}
        >
          <div className="warn-box">Chỉ SKU đã liên kết và không nằm trong danh sách không đồng bộ mới được đẩy.</div>
          <CheckOption title="Tồn kho" text="Tổng có thể bán của kho nhận đơn" defaultChecked />
          <CheckOption title="Giá bán" text="Giá bán hiện tại trên Gomika" defaultChecked />
        </ConfirmDialog>
      )}
      {dialog === "disconnect" && (
        <DisconnectDialog
          channel={channel}
          busy={busy}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            if (marketplace) {
              comingSoon("Ngắt kết nối gian hàng");
              setDialog(null);
              return;
            }
            if (await save({ status: "DISCONNECTED" }, `Đã ngắt kết nối ${channel.name}.`)) setDialog(null);
          }}
        />
      )}
      {dialog === "edit" && (
        <ChannelForm
          channel={channel}
          warehouses={activeWarehouses}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null);
            await channels.reload();
          }}
        />
      )}
    </div>
  );
}

function SyncToggle({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="sync-toggle">
      <button type="button" role="switch" aria-checked={false} aria-label={title} className="switch" onClick={() => comingSoon(title)}>
        <i />
      </button>
      <div className="grow">
        <div className="strong">{title}</div>
        <div className="hint">{hint}</div>
      </div>
      <Badge tone="amber">Chưa mở</Badge>
    </div>
  );
}

function CheckOption({ title, text, defaultChecked }: { title: string; text: string; defaultChecked?: boolean }) {
  return (
    <label className="check-option">
      <input type="checkbox" defaultChecked={defaultChecked} />
      <span>
        <span className="strong">{title}</span>
        <span className="hint">{text}</span>
      </span>
    </label>
  );
}

function ConfirmDialog({
  title,
  action,
  children,
  onClose,
  onConfirm,
}: {
  title: string;
  action: string;
  children: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="primary" onClick={onConfirm}>
            {action}
          </button>
        </>
      }
    >
      <div className="stack">{children}</div>
    </Modal>
  );
}

/** Screen 26 · Ngắt kết nối: type the shop name to confirm. */
function DisconnectDialog({ channel, busy, onClose, onConfirm }: { channel: Channel; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  const [typed, setTyped] = useState("");
  return (
    <Modal
      title={`Ngắt kết nối ${CHANNEL_LABELS[channel.channelType]} · ${channel.name}?`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Hủy</button>
          <button className="danger-solid" disabled={busy || typed.trim() !== channel.name} onClick={onConfirm}>
            Ngắt kết nối
          </button>
        </>
      }
    >
      <p className="muted">Gomika dừng nhận đơn mới từ kênh này. Đơn đang giữ hàng vẫn được xử lý như bình thường.</p>
      <div className="warn-box">Đơn hàng, sản phẩm, liên kết SKU và nhật ký đã nhận vẫn được giữ để tra cứu và báo cáo. Kết nối lại cùng shop sẽ nối tiếp dữ liệu, không tạo trùng.</div>
      <label>
        Nhập đúng tên gian hàng "{channel.name}" để xác nhận
        <input value={typed} placeholder={channel.name} onChange={(e) => setTyped(e.target.value)} />
      </label>
    </Modal>
  );
}

type SyncTab = "runs" | "retry" | "history";

/** Screen 27 · Theo dõi đồng bộ (28 opens from a run row once syncing exists). */
export function SyncMonitorPage() {
  const [tab, setTab] = useState<SyncTab>("runs");
  return (
    <div>
      <PageHead title="Theo dõi đồng bộ" sub="Các lần Gomika lấy đơn, sản phẩm và đẩy tồn với sàn." />
      <PreviewBanner>Đồng bộ tự động chạy khi đã kết nối Shopee, TikTok Shop hoặc Website, phần này đang phát triển.</PreviewBanner>
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: "runs", label: "Lần chạy", count: 0 },
          { key: "retry", label: "Lỗi cần chạy lại", count: 0 },
          { key: "history", label: "Import lịch sử", count: 0 },
        ]}
      />
      <div className="stats" style={{ marginTop: 16 }}>
        <StatCard label="Đồng bộ thành công gần nhất" value="—" />
        <StatCard label="Lần chạy lỗi" value={0} />
        <StatCard label="Lỗi cần xử lý trước" value={0} />
        <StatCard label="SKU chưa ghép" value="—" />
      </div>
      <section className="card flush striped-list">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>STT</th>
              <th>Thời điểm</th>
              <th>Kênh bán</th>
              <th>Gian hàng</th>
              <th>Loại dữ liệu</th>
              <th>Kết quả</th>
              <th className="num">Thành công / lỗi</th>
              <th className="num">Thời gian</th>
              <th className="num">Lần thử</th>
              <th>Lỗi và hành động</th>
            </tr>
          </thead>
        </table>
        <Empty>
          {tab === "runs" && "Chưa có lần đồng bộ nào."}
          {tab === "retry" && "Không có lỗi cần chạy lại."}
          {tab === "history" && "Chưa có lần import đơn lịch sử nào."}
        </Empty>
      </section>
    </div>
  );
}
