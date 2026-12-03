import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../session";

/** Screen 01 · Trang chủ: the public home page. */
export function LandingPage() {
  const { me } = useSession();
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-inner">
          <Link to="/" className="landing-brand">
            <span className="logo-mark">G</span> Gomika
          </Link>
          <nav>
            <a href="#tinh-nang">Tính năng</a>
            <a href="#bat-dau">Cách bắt đầu</a>
          </nav>
          <div className="landing-actions">
            {me ? (
              <Link className="button primary" to="/app">
                Vào cửa hàng
              </Link>
            ) : (
              <>
                <Link className="button" to="/login">
                  Đăng nhập
                </Link>
                <Link className="button primary" to="/register">
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="landing-hero landing-inner">
        <div className="hero-copy">
          <span className="hero-tag">
            <i /> Nền tảng bán hàng đa kênh
          </span>
          <h1>
            Kết nối mọi kênh bán.
            <br />
            Quản lý đơn hàng
            <br />
            về <span className="underline">một nơi</span>.
          </h1>
          <p>Gomika gom đơn từ Shopee, TikTok Shop và website về một nơi, trừ tồn đúng kho và cho bạn thấy ngay đơn nào cần xử lý.</p>
          <div className="hero-buttons">
            <Link className="button primary large" to={me ? "/app" : "/register"}>
              Bắt đầu miễn phí →
            </Link>
            <a className="button large" href="#tinh-nang">
              Xem tính năng
            </a>
          </div>
        </div>
        <HeroMockup />
      </section>

      <section id="tinh-nang" className="landing-section landing-inner">
        <div className="eyebrow">Vì sao nên chọn Gomika?</div>
        <h2>Giải pháp toàn diện cho người bán đa kênh</h2>
        <div className="feature-grid">
          <Feature icon={<LinkIcon />} title="Đồng bộ đơn hàng tự động" text="Đơn mọi kênh về một danh sách chung." />
          <Feature icon={<BoxIcon />} title="Quản lý tồn kho chính xác" text="Tồn cập nhật theo trạng thái đơn, từng kho." />
          <Feature icon={<BarsIcon />} title="Tối ưu vận hành" text="Ít thao tác lặp, thấy sớm đơn cần xử lý." />
          <Feature icon={<ShieldIcon />} title="Báo cáo rõ ràng" text="Doanh thu, tồn kho, dòng tiền theo kênh." />
          <Feature icon={<HeadsetIcon />} title="Dễ mở rộng" text="Thêm gian hàng, kho, nhân viên khi cần." />
        </div>
      </section>

      <section id="bat-dau" className="landing-section landing-inner">
        <div className="eyebrow">Bắt đầu</div>
        <h2>Sẵn sàng bán hàng sau 3 bước</h2>
        <div className="step-grid">
          <Step no="01" title="Đăng ký tài khoản" text="Đăng ký bằng email hoặc số điện thoại. Một tài khoản dùng cho mọi cửa hàng bạn tham gia." />
          <Step no="02" title="Tạo cửa hàng" text="Nhập tên, danh mục, quốc gia và tiền tệ. Bạn là chủ cửa hàng (OWNER)." />
          <Step no="03" title="Kết nối kênh bán" text="Đăng nhập tài khoản người bán và ủy quyền. Sản phẩm trên sàn tự đồng bộ về Gomika." />
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-inner">© {new Date().getFullYear()} Gomika</div>
      </footer>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="feature-card">
      <span className="feature-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function Step({ no, title, text }: { no: string; title: string; text: string }) {
  return (
    <div className="step-card">
      <div className="step-no">{no}</div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

/** The small dashboard picture beside the headline, drawn in HTML. */
function HeroMockup() {
  const orders = [
    ["#DH10248", "Shopee", "Chờ xử lý", "amber"],
    ["#DH10247", "TikTok Shop", "Đang giao", "blue"],
    ["#DH10246", "Website", "Đã giao", "green"],
  ];
  const statuses = [
    ["Chờ xử lý", 12, "#f59e0b"],
    ["Chờ lấy hàng", 34, "#3b82f6"],
    ["Đang giao", 86, "#6366f1"],
    ["Đã giao", 96, "#0f9f6e"],
    ["Hoàn", 4, "#ef4444"],
  ] as const;
  return (
    <div className="hero-visual" aria-hidden>
      <div className="hero-ring" />
      <span className="float-badge b1">S</span>
      <span className="float-badge b2 dark">♪</span>
      <span className="float-badge b3">▤</span>
      <span className="float-badge b4">◎</span>
      <span className="float-badge b5">⊕</span>
      <div className="mock-app">
        <div className="mock-side">
          <div className="mock-brand">
            <span className="logo-mark">G</span> Gomika
          </div>
          {["Tổng quan", "Đơn hàng", "Sản phẩm", "Tồn kho", "Khách hàng", "Báo cáo", "Cài đặt"].map((l, i) => (
            <div key={l} className={`mock-link ${i === 0 ? "active" : ""}`}>
              {l}
            </div>
          ))}
        </div>
        <div className="mock-main">
          <div className="mock-search">Tìm đơn, sản phẩm, khách hàng…</div>
          <div className="mock-stats">
            <div>
              <small>Đơn hôm nay</small>
              <b>256</b>
              <em>↑ 18%</em>
            </div>
            <div>
              <small>Doanh thu</small>
              <b>42.500.000₫</b>
              <em>↑ 12%</em>
            </div>
            <div>
              <small>Sản phẩm</small>
              <b>1.280</b>
              <em>↑ 5%</em>
            </div>
          </div>
          <svg className="mock-chart" viewBox="0 0 300 70" preserveAspectRatio="none">
            <path d="M0 55 C30 40 50 45 80 35 S130 50 160 30 S220 20 250 28 S290 12 300 15 L300 70 L0 70 Z" fill="#e8f6ef" />
            <path d="M0 55 C30 40 50 45 80 35 S130 50 160 30 S220 20 250 28 S290 12 300 15" fill="none" stroke="#0f9f6e" strokeWidth="2.5" />
          </svg>
          <div className="mock-orders">
            <small>Đơn hàng mới nhất</small>
            {orders.map(([code, channel, status, tone]) => (
              <div key={code} className="mock-order">
                <span>{code}</span>
                <span>{channel}</span>
                <span className={`pill ${tone}`}>{status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mock-status">
        <small>Trạng thái đơn hàng</small>
        {statuses.map(([label, n, color]) => (
          <div key={label}>
            <i style={{ background: color }} />
            {label}
            <b>{n}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

const svg = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const LinkIcon = () => (
  <svg {...svg}>
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </svg>
);
const BoxIcon = () => (
  <svg {...svg}>
    <path d="M21 8l-9-5-9 5 9 5 9-5z" />
    <path d="M3 8v8l9 5 9-5V8" />
    <path d="M12 13v8" />
  </svg>
);
const BarsIcon = () => (
  <svg {...svg}>
    <path d="M6 20v-6M12 20V8M18 20v-10" />
  </svg>
);
const ShieldIcon = () => (
  <svg {...svg}>
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />
  </svg>
);
const HeadsetIcon = () => (
  <svg {...svg}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
    <rect x="3" y="14" width="4" height="6" rx="1.5" />
    <rect x="17" y="14" width="4" height="6" rx="1.5" />
  </svg>
);
