import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useSession } from "../session";
import type { OpeningDeclaration, Page, Sku, WarehouseDetail } from "../types";
import { Alert, Badge, BASE, blank, dateTime, Modal, num, PageHead, query, SkuPicker, toLocalInput, useAction, useLoad } from "../ui";

/** Tồn đầu kỳ: pick a warehouse. */
export function OpeningStockIndexPage() {
  const navigate = useNavigate();
  const canDeclare = useSession().can("OPENING_STOCK_DECLARE");
  const list = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  return (
    <div>
      <PageHead title="Tồn đầu kỳ" sub="Mỗi kho đếm hàng thực tế tại một mốc thời gian T0 rồi chốt; sau khi chốt, tồn chỉ đổi qua đơn, phiếu nhập và điều chỉnh." />
      {list.error && <div className="alert error">{list.error}</div>}
      <section className="card flush">
        <table>
          <thead>
            <tr>
              <th>Kho</th>
              <th>Trạng thái</th>
              <th>Mốc kiểm đếm</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(list.data ?? [])
              .filter((w) => w.status === "ACTIVE")
              .map((w) => (
                <tr key={w.warehouseId} className="clickable" onClick={() => navigate(`/app/warehouses/${w.warehouseId}/opening-stock`)}>
                  <td className="strong">{w.name}</td>
                  <td>{w.openingLocked ? <Badge tone="green">Đã chốt</Badge> : <Badge tone="amber">Chưa chốt</Badge>}</td>
                  <td>{dateTime(w.openingCountedAt)}</td>
                  <td className="actions">
                    <button className="link">{w.openingLocked || !canDeclare ? "Xem" : "Khai báo"}</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

interface Line {
  skuId: string;
  skuCode: string;
  name: string;
  quantity: string;
  unitCost: string;
  note: string;
}

/** UC-05.0 Khai báo tồn đầu kỳ for one warehouse: save drafts, then lock once. */
export function OpeningStockPage() {
  const { warehouseId } = useParams();
  const { can } = useSession();
  const warehouses = useLoad(() => api.get<WarehouseDetail[]>(`${BASE}/inventory/warehouses`), []);
  const declaration = useLoad(() => api.get<OpeningDeclaration>(`${BASE}/inventory/warehouses/${warehouseId}/opening-stock`), [warehouseId]);
  const { message, busy, run } = useAction();
  const [lines, setLines] = useState<Line[]>([]);
  const [countedAt, setCountedAt] = useState(toLocalInput(new Date()));
  const [filter, setFilter] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [dirty, setDirty] = useState(false);

  const warehouse = warehouses.data?.find((w) => w.warehouseId === warehouseId);
  const d = declaration.data;
  const locked = d?.status === "LOCKED";
  const canDeclare = can("OPENING_STOCK_DECLARE") && !locked;
  const canCost = can("COST_UPDATE");

  useEffect(() => {
    if (!d) return;
    setLines(
      d.lines.map((l) => ({
        skuId: l.skuId,
        skuCode: l.skuCode,
        name: l.name,
        quantity: String(l.quantity),
        unitCost: l.unitCost === null ? "" : String(l.unitCost),
        note: l.note ?? "",
      })),
    );
    if (d.countedAt) setCountedAt(toLocalInput(new Date(d.countedAt)));
    setDirty(false);
  }, [d]);

  function add(skus: Sku[]) {
    const have = new Set(lines.map((l) => l.skuId));
    const extra = skus
      .filter((s) => s.kind === "STANDARD" && !have.has(s.skuId))
      .map((s) => ({ skuId: s.skuId, skuCode: s.skuCode, name: s.name, quantity: "", unitCost: "", note: "" }));
    setLines([...lines, ...extra]);
    setDirty(true);
  }

  async function addAll() {
    await run(async () => {
      const all: Sku[] = [];
      for (let page = 0; page < 50; page++) {
        const result = await api.get<Page<Sku>>(`${BASE}/skus${query({ kind: "STANDARD", status: "ACTIVE", page, size: 200 })}`);
        all.push(...result.items);
        if (page + 1 >= result.totalPages) break;
      }
      add(all);
    });
  }

  function update(skuId: string, patch: Partial<Line>) {
    setLines(lines.map((l) => (l.skuId === skuId ? { ...l, ...patch } : l)));
    setDirty(true);
  }

  async function save() {
    const body = {
      countedAt: new Date(countedAt).toISOString(),
      lines: lines
        .filter((l) => l.quantity !== "")
        .map((l) => ({
          skuId: l.skuId,
          quantity: Number(l.quantity),
          unitCost: canCost && l.unitCost !== "" ? Number(l.unitCost) : null,
          note: blank(l.note),
        })),
    };
    const ok = await run(async () => declaration.setData(await api.put<OpeningDeclaration>(`${BASE}/inventory/warehouses/${warehouseId}/opening-stock`, body)), "Đã lưu nháp.");
    return ok;
  }

  async function lock() {
    if (dirty && !(await save())) return;
    const ok = await run(
      async () =>
        declaration.setData(
          await api.post<OpeningDeclaration>(`${BASE}/inventory/warehouses/${warehouseId}/opening-stock/lock`, {
            countedAt: new Date(countedAt).toISOString(),
          }),
        ),
      "Đã chốt tồn đầu kỳ. Tồn kho của kho này bắt đầu tính từ mốc T0.",
    );
    setConfirming(false);
    if (ok) await warehouses.reload();
  }

  const shown = lines.filter((l) => !filter || `${l.skuCode} ${l.name}`.toLowerCase().includes(filter.toLowerCase()));
  const totalQty = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);

  return (
    <div>
      <Link className="back" to="/app/opening-stock">
        ← Tồn đầu kỳ
      </Link>
      <PageHead
        title={`Tồn đầu kỳ · ${warehouse?.name ?? "…"}`}
        sub={
          locked ? (
            <>
              <Badge tone="green">Đã chốt</Badge> lúc {dateTime(d?.lockedAt)} · mốc kiểm đếm {dateTime(d?.countedAt)}
            </>
          ) : (
            <>
              <Badge tone="amber">Nháp</Badge> Lưu nháp nhiều lần; chốt một lần duy nhất.
            </>
          )
        }
      >
        {canDeclare && (
          <>
            <button onClick={() => void save()} disabled={busy}>
              Lưu nháp
            </button>
            <button className="primary" onClick={() => setConfirming(true)} disabled={busy}>
              Chốt tồn đầu kỳ
            </button>
          </>
        )}
      </PageHead>
      <Alert message={message} />
      {declaration.error && <div className="alert error">{declaration.error}</div>}
      {d && (
        <div className="stats">
          <div className="stat">
            <div className="label">SKU đã khai báo</div>
            <div className="value">{num(lines.filter((l) => l.quantity !== "").length)}</div>
          </div>
          <div className="stat">
            <div className="label">Tổng số lượng</div>
            <div className="value">{num(totalQty)}</div>
          </div>
          {!locked && (
            <>
              <div className="stat">
                <div className="label">SKU đang bán chưa khai báo</div>
                <div className="value">{num(d.blankSkuCount)}</div>
              </div>
              <div className="stat">
                <div className="label">Đơn chờ sẽ được giữ hàng</div>
                <div className="value">{num(d.pendingOrderCount)}</div>
              </div>
            </>
          )}
        </div>
      )}
      <section className="card flush">
        <div className="toolbar">
          {canDeclare && (
            <>
              <label style={{ marginBottom: 0, flexDirection: "row", alignItems: "center" }}>
                Mốc kiểm đếm T0
                <input type="datetime-local" value={countedAt} onChange={(e) => (setCountedAt(e.target.value), setDirty(true))} />
              </label>
              <div style={{ width: 280 }}>
                <SkuPicker kind="STANDARD" exclude={lines.map((l) => l.skuId)} onPick={(sku) => add([sku])} placeholder="Thêm SKU…" />
              </div>
              <button onClick={() => void addAll()} disabled={busy}>
                Thêm mọi SKU đang bán
              </button>
            </>
          )}
          <input className="search" placeholder="Lọc trong danh sách" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        <table>
          <thead>
            <tr>
              <th>Mã SKU</th>
              <th>Tên</th>
              <th className="num">Số lượng đếm được</th>
              {(canCost || locked) && <th className="num">Giá vốn (₫)</th>}
              <th>Ghi chú</th>
              {canDeclare && <th />}
            </tr>
          </thead>
          <tbody>
            {shown.map((l) => (
              <tr key={l.skuId}>
                <td className="mono">{l.skuCode}</td>
                <td>{l.name}</td>
                <td className="num">
                  {canDeclare ? (
                    <input className="qty" inputMode="numeric" value={l.quantity} placeholder="0" onChange={(e) => update(l.skuId, { quantity: e.target.value.replace(/\D/g, "") })} />
                  ) : (
                    num(Number(l.quantity))
                  )}
                </td>
                {(canCost || locked) && (
                  <td className="num">
                    {canDeclare ? (
                      <input className="money" inputMode="numeric" value={l.unitCost} onChange={(e) => update(l.skuId, { unitCost: e.target.value.replace(/\D/g, "") })} />
                    ) : l.unitCost === "" ? (
                      "—"
                    ) : (
                      num(Number(l.unitCost))
                    )}
                  </td>
                )}
                <td>{canDeclare ? <input value={l.note} maxLength={200} onChange={(e) => update(l.skuId, { note: e.target.value })} /> : l.note}</td>
                {canDeclare && (
                  <td>
                    <button className="icon" onClick={() => (setLines(lines.filter((x) => x.skuId !== l.skuId)), setDirty(true))}>
                      ×
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  {canDeclare ? "Thêm SKU và nhập số lượng đếm được tại mốc T0." : "Không có dòng nào."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      {confirming && d && (
        <Modal
          title={`Chốt tồn đầu kỳ ${warehouse?.name ?? ""}?`}
          onClose={() => setConfirming(false)}
          footer={
            <>
              <button onClick={() => setConfirming(false)}>Hủy</button>
              <button className="primary" disabled={busy} onClick={() => void lock()}>
                Chốt
              </button>
            </>
          }
        >
          <p>
            Mốc kiểm đếm: <strong>{new Date(countedAt).toLocaleString("vi-VN")}</strong>
          </p>
          <ul className="muted">
            <li>{num(lines.filter((l) => l.quantity !== "").length)} SKU có số lượng; SKU đang bán còn lại tính là 0.</li>
            <li>{num(d.pendingOrderCount)} đơn chờ xử lý sẽ được giữ hàng ngay.</li>
            <li>Sau khi chốt không sửa được; sai lệch xử lý bằng phiếu điều chỉnh tồn.</li>
          </ul>
        </Modal>
      )}
    </div>
  );
}
