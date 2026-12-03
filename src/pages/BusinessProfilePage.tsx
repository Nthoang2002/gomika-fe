import { useState, type FormEvent } from "react";
import { api, formatTime, type BusinessProfile } from "../api";
import { errorMessage, useSession } from "../session";
import { PageHead } from "../ui";

const TIMEZONES = ["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore", "Asia/Tokyo", "UTC"];

/** UC-01.7 */
export function BusinessProfilePage() {
  const { business, can, refreshBusiness } = useSession();
  const editable = can("BUSINESS_UPDATE");
  const [form, setForm] = useState({
    name: business?.name ?? "",
    timezone: business?.timezone ?? "Asia/Ho_Chi_Minh",
    contactPhone: business?.contactPhone ?? "",
    contactEmail: business?.contactEmail ?? "",
    address: business?.address ?? "",
  });
  const [message, setMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  if (!business) return null;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      form.timezone !== business!.timezone &&
      !confirm("Thời gian hiển thị và cách chia ngày/tháng sẽ thay đổi kể từ bây giờ. Tiếp tục?")
    ) {
      return;
    }
    try {
      await api.put<BusinessProfile>("/api/current-business", form);
      await refreshBusiness();
      setMessage({ kind: "info", text: "Đã lưu." });
    } catch (e) {
      setMessage({ kind: "error", text: errorMessage(e) });
    }
  }

  const set = (field: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <div className="business-profile">
      <PageHead title="Thông tin shop" />
      {message && <div className={`alert ${message.kind}`}>{message.text}</div>}
      <form className="card form-grid" onSubmit={save}>
        <label className="full">
          Tên shop *
          <input value={form.name} onChange={set("name")} disabled={!editable} minLength={2} maxLength={100} required />
        </label>
        <label>
          Mã cửa hàng
          <input value={business.slug} disabled />
        </label>
        <label>
          Tiền tệ
          <input value={business.currency} disabled />
        </label>
        <label>
          Múi giờ
          <select value={form.timezone} onChange={set("timezone")} disabled={!editable}>
            {TIMEZONES.map((tz) => (
              <option key={tz}>{tz}</option>
            ))}
          </select>
        </label>
        <label>
          Số điện thoại
          <input value={form.contactPhone} onChange={set("contactPhone")} disabled={!editable} pattern="0[0-9]{9}" />
        </label>
        <label>
          Email liên hệ
          <input type="email" value={form.contactEmail} onChange={set("contactEmail")} disabled={!editable} />
        </label>
        <label className="full">
          Địa chỉ
          <input value={form.address} onChange={set("address")} disabled={!editable} maxLength={500} />
        </label>
        <div className="full row-between">
          <span className="muted small">Tạo lúc {formatTime(business.createdAt)}</span>
          {editable ? <div className="row">
            <button type="button" onClick={() => {
              setForm({ name: business.name, timezone: business.timezone, contactPhone: business.contactPhone ?? "", contactEmail: business.contactEmail ?? "", address: business.address ?? "" });
              setMessage(null);
            }}>Hủy thay đổi</button>
            <button className="primary">Lưu thay đổi</button>
          </div> : <span className="muted">Bạn chỉ có quyền xem.</span>}
        </div>
      </form>
    </div>
  );
}
