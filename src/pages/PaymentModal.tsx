import { useMemo, useState, type FormEvent } from "react";
import { api } from "../api";
import type { Order, PaymentChannel, PaymentKind, PaymentMethod, PaymentRecord } from "../types";
import { Alert, BASE, dateTime, Modal, money, PAYMENT_CHANNEL, useAction } from "../ui";

/** What the payment form needs from an order (detail or list row). */
export interface PayableOrder {
  orderId: string;
  code: string;
  total: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
}

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Records one amount received (or paid back). Nothing is marked paid without an amount and the
 * person who records it; the server refuses more than what is due or what was received. The
 * request key is made once per opening so a double click records once.
 */
export function PaymentModal({
  order,
  kind,
  onClose,
  onSaved,
}: {
  order: PayableOrder;
  kind: PaymentKind;
  onClose: () => void;
  /** Called with the updated order and a confirmation text. */
  onSaved: (order: Order, text: string) => void;
}) {
  const { message, busy, run } = useAction();
  const due = Math.max(0, order.total - order.paidAmount);
  const refund = kind === "REFUND";
  const [amount, setAmount] = useState(String(refund ? order.paidAmount : due));
  const defaultMethod: PaymentChannel = order.paymentMethod === "COD" && !refund ? "COD" : "BANK_TRANSFER";
  const [method, setMethod] = useState<PaymentChannel>(defaultMethod);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const requestKey = useMemo(newKey, []);
  const value = Number(amount.replace(/[^0-9]/g, ""));
  const limit = refund ? order.paidAmount : due;
  const invalid = !value || value <= 0 || value > limit;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (invalid || !checked) return;
    let saved: Order | null = null;
    const text = refund ? `Đã ghi hoàn ${money(value)} cho ${order.code}.` : `Đã ghi nhận ${money(value)} cho ${order.code}.`;
    const ok = await run(async () => {
      saved = await api.post<Order>(`${BASE}/orders/${order.orderId}/payments`, {
        kind,
        method,
        amount: value,
        reference: reference.trim() || null,
        note: note.trim() || null,
        requestKey,
      });
    });
    if (ok && saved) onSaved(saved, text);
  }

  return (
    <Modal
      title={`${refund ? "Ghi hoàn tiền" : "Ghi nhận đã thu"} · ${order.code}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose}>
            Hủy
          </button>
          <button className="primary" form="payment-form" disabled={busy || invalid || !checked}>
            {refund ? "Ghi hoàn tiền" : "Ghi nhận"}
          </button>
        </>
      }
    >
      <Alert message={message} />
      <form id="payment-form" className="form-grid" onSubmit={submit}>
        <p className="muted" style={{ gridColumn: "1 / -1", margin: 0 }}>
          Tổng đơn {money(order.total)} · đã thu {money(order.paidAmount)} ·{" "}
          {refund ? `có thể hoàn tối đa ${money(order.paidAmount)}` : `còn phải thu ${money(due)}`}.
        </p>
        <label>
          Số tiền (đ)
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          {value > limit && <span className="hint" style={{ color: "var(--danger)" }}>Không được vượt {money(limit)}.</span>}
        </label>
        <label>
          Hình thức
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentChannel)}>
            {(Object.keys(PAYMENT_CHANNEL) as PaymentChannel[]).map((key) => (
              <option key={key} value={key}>
                {PAYMENT_CHANNEL[key]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mã giao dịch / chứng từ
          <input value={reference} maxLength={100} placeholder="VD: FT2612…" onChange={(e) => setReference(e.target.value)} />
        </label>
        <label>
          Ghi chú
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="checkbox" style={{ gridColumn: "1 / -1" }}>
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {refund
            ? "Tôi đã chuyển trả số tiền này cho khách."
            : method === "BANK_TRANSFER"
              ? "Tôi đã thấy số tiền này về tài khoản của shop."
              : "Shop đã thực nhận số tiền này."}
        </label>
      </form>
    </Modal>
  );
}

/** The payment rows of an order, oldest first. */
export function PaymentHistory({ payments }: { payments: PaymentRecord[] }) {
  if (!payments.length) return <p className="muted">Chưa ghi nhận khoản thu nào.</p>;
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {payments.map((p) => (
        <li key={p.paymentId} className="info-row" style={{ alignItems: "flex-start" }}>
          <span>
            <strong style={p.kind === "REFUND" ? { color: "var(--danger)" } : undefined}>
              {p.kind === "REFUND" ? "Hoàn " : "Thu "}
              {money(p.amount)}
            </strong>{" "}
            · {PAYMENT_CHANNEL[p.method]}
            {p.reference ? ` · ${p.reference}` : ""}
            <div className="sub">
              {dateTime(p.receivedAt)}
              {p.recordedByName ? ` · ${p.recordedByName}` : ""}
              {p.note ? ` · ${p.note}` : ""}
            </div>
          </span>
        </li>
      ))}
    </ul>
  );
}
