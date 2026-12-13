import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { Order } from "../types";
import { BASE, CARRIERS, dateTime, money, PAYMENT_METHOD } from "../ui";

const MAX_ORDERS = 50;

function address(o: Order) {
  const c = o.customer;
  if (!c) return "";
  return [c.addressLine, c.ward, c.district, c.province].filter(Boolean).join(", ");
}

/**
 * Phiếu giao hàng: one slip per order, one per printed page. Opened from the order list (several
 * orders, ?ids=a,b) or the order detail. Prices shown are those stored on the order.
 */
export function OrderPrintPage() {
  const [params] = useSearchParams();
  const { business } = useSession();
  const ids = (params.get("ids") ?? "").split(",").filter(Boolean).slice(0, MAX_ORDERS);
  const key = ids.join(",");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    const wanted = key.split(",").filter(Boolean);
    Promise.all(wanted.map((id) => api.get<Order>(`${BASE}/orders/${id}`)))
      .then((loaded) => {
        if (live) setOrders(loaded);
      })
      .catch((e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : "Không tải được đơn.");
      });
    return () => {
      live = false;
    };
  }, [key]);

  useEffect(() => {
    if (orders && orders.length > 0) {
      const timer = window.setTimeout(() => window.print(), 300);
      return () => window.clearTimeout(timer);
    }
  }, [orders]);

  if (ids.length === 0) return <div className="print-page">Chưa chọn đơn nào.</div>;

  return (
    <div className="print-page">
      <div className="print-toolbar no-print">
        <Link to="/app/orders">← Đơn hàng</Link>
        <span className="spacer" />
        {orders && <span className="muted">{orders.length} phiếu</span>}
        <button className="primary" disabled={!orders} onClick={() => window.print()}>
          In
        </button>
      </div>
      {error && <div className="alert error">{error}</div>}
      {!orders && !error && <div className="muted">Đang tải…</div>}
      {orders?.map((o) => (
        <article key={o.orderId} className="slip">
          <header className="slip-head">
            <div>
              <div className="slip-shop">{business?.name}</div>
              {business?.contactPhone && <div>ĐT: {business.contactPhone}</div>}
              {business?.address && <div>{business.address}</div>}
            </div>
            <div className="slip-code">
              <div>PHIẾU GIAO HÀNG</div>
              <strong>{o.code}</strong>
              <div>{dateTime(o.orderedAt)}</div>
            </div>
          </header>
          <section className="slip-to">
            <div>
              Người nhận: <strong>{o.customer?.name ?? "Khách lẻ"}</strong>
            </div>
            <div>
              SĐT: <strong>{o.customer?.phone ?? "—"}</strong>
            </div>
            <div>Địa chỉ: {address(o) || "—"}</div>
            {o.carrier && (
              <div>
                Vận chuyển: {CARRIERS[o.carrier]}
                {o.trackingCode ? ` · ${o.trackingCode}` : ""}
              </div>
            )}
          </section>
          <table className="slip-lines">
            <thead>
              <tr>
                <th>#</th>
                <th>Sản phẩm</th>
                <th className="num">SL</th>
                <th className="num">Đơn giá</th>
                <th className="num">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {o.lines.map((l) => (
                <tr key={l.lineId}>
                  <td>{l.lineNo}</td>
                  <td>
                    {l.name}
                    <div className="sub">{l.skuCode}</div>
                  </td>
                  <td className="num">{l.quantity}</td>
                  <td className="num">{money(l.unitPrice)}</td>
                  <td className="num">{money(l.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="slip-sum">
            <dt>Tạm tính</dt>
            <dd>{money(o.subtotal)}</dd>
            {o.discount > 0 && (
              <>
                <dt>Giảm giá</dt>
                <dd>-{money(o.discount)}</dd>
              </>
            )}
            <dt>Phí giao hàng</dt>
            <dd>{money(o.shippingFee)}</dd>
            {o.surcharge > 0 && (
              <>
                <dt>Phụ thu</dt>
                <dd>{money(o.surcharge)}</dd>
              </>
            )}
            <dt>Tổng</dt>
            <dd>{money(o.total)}</dd>
            <dt className="slip-cod">Thu hộ (COD)</dt>
            <dd className="slip-cod">{money(o.codAmount)}</dd>
          </dl>
          <div className="slip-foot">
            <div>Thanh toán: {PAYMENT_METHOD[o.paymentMethod]}</div>
            {o.note && <div>Ghi chú: {o.note}</div>}
          </div>
        </article>
      ))}
    </div>
  );
}
