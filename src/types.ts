// Response and request shapes of the catalog, inventory, purchasing and order APIs.
// Money is whole VND.

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export type CatalogStatus = "ACTIVE" | "INACTIVE";
export type SkuKind = "STANDARD" | "BUNDLE";

export interface ProductSummary {
  productId: string;
  code: string;
  name: string;
  category: string | null;
  brand: string | null;
  imageUrl: string | null;
  status: CatalogStatus;
  variantCount: number;
  minSalePrice: number;
  maxSalePrice: number;
  createdAt: string;
  minCost: number | null;
  maxCost: number | null;
  onHand: number | null;
  reserved: number | null;
}

export interface Sku {
  skuId: string;
  productId: string | null;
  productCode: string | null;
  kind: SkuKind;
  skuCode: string;
  name: string;
  optionValues: string[] | null;
  barcode: string | null;
  salePrice: number;
  weightGrams: number | null;
  imageUrl: string | null;
  unit: string | null;
  status: CatalogStatus;
  statusReason: string | null;
  codeLocked: boolean;
  currentCost: number | null;
}

export interface Product {
  productId: string;
  code: string;
  name: string;
  category: string | null;
  brand: string | null;
  unit: string | null;
  description: string | null;
  imageUrl: string | null;
  optionNames: string[] | null;
  status: CatalogStatus;
  createdAt: string;
  updatedAt: string;
  variants: Sku[];
}

export interface Bundle {
  sku: Sku;
  versionNo: number;
  components: { skuId: string; skuCode: string; name: string; status: CatalogStatus; quantity: number }[];
}

export interface Cost {
  costId: string;
  unitCost: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  source: "MANUAL" | "OPENING_STOCK" | "PURCHASE";
  note: string | null;
  createdAt: string;
}

export interface PriceChange {
  oldPrice: number | null;
  newPrice: number;
  changedAt: string;
}

export interface WarehouseDetail {
  warehouseId: string;
  name: string;
  code: string;
  isDefault: boolean;
  address: string | null;
  phone: string | null;
  status: "ACTIVE" | "INACTIVE";
  openingLocked: boolean;
  openingCountedAt: string | null;
  openingLockedAt: string | null;
  allowOrders: boolean;
  available: number;
  channels: ChannelType[];
}

export interface OpeningDeclaration {
  warehouseId: string;
  status: "DRAFT" | "LOCKED";
  countedAt: string | null;
  lockedAt: string | null;
  lines: { skuId: string; skuCode: string; name: string; quantity: number; unitCost: number | null; note: string | null }[];
  declaredSkuCount: number;
  blankSkuCount: number;
  pendingOrderCount: number;
}

export type StockLevel = "OUT_OF_STOCK" | "LOW" | "IN_STOCK";

export interface StockRow {
  skuId: string;
  productId: string | null;
  skuCode: string;
  name: string;
  productName: string | null;
  category: string | null;
  kind: SkuKind;
  optionValues: string[] | null;
  imageUrl: string | null;
  status: CatalogStatus;
  declared: boolean;
  onHand: number;
  reserved: number;
  available: number;
  returning: number;
  damaged: number;
  soldLast7Days: number;
  level: StockLevel;
  unitCost: number | null;
  stockValue: number | null;
}

export interface StockPage extends Page<StockRow> {
  totals: { onHand: number; reserved: number; available: number; returning: number; damaged: number; stockValue: number | null };
}

export interface SkuStock {
  total: StockRow;
  warehouses: {
    warehouseId: string;
    warehouseName: string;
    declared: boolean;
    onHand: number;
    reserved: number;
    available: number;
    returning: number;
    damaged: number;
  }[];
  components: { skuId: string; skuCode: string; name: string; quantity: number; available: number }[];
}

export interface Movement {
  movementId: string;
  warehouseName: string;
  type: string;
  metric: "ON_HAND" | "RESERVED" | "RETURNING" | "DAMAGED";
  quantity: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  referenceCode: string | null;
  actorName: string | null;
  note: string | null;
  occurredAt: string;
}

export type AdjustmentReason = "RECOUNT" | "DAMAGED" | "LOST" | "SAMPLE_GIFT" | "PERIODIC_COUNT" | "OTHER";

export interface Adjustment {
  adjustmentId: string;
  code: string;
  warehouseName: string;
  skuId: string;
  skuCode: string;
  skuName: string;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: AdjustmentReason;
  note: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface Supplier {
  supplierId: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
}

export type ReceiptStatus = "DRAFT" | "CONFIRMED" | "COMPLETED" | "CANCELLED";

export interface ReceiptLine {
  lineId: string;
  skuId: string;
  skuCode: string;
  name: string;
  productName: string | null;
  optionValues: string[];
  imageUrl: string | null;
  quantity: number;
  unitCost: number | null;
  discount: number | null;
  amount: number | null;
  landedCost: number | null;
  costAfter: number | null;
  receivedGood: number;
  receivedDamaged: number;
}

export interface Receipt {
  receiptId: string;
  code: string;
  supplierId: string | null;
  supplierName: string | null;
  warehouseId: string;
  warehouseName: string;
  status: ReceiptStatus;
  receiptType: "SUPPLIER" | "OTHER";
  note: string | null;
  invoiceNo: string | null;
  expectedAt: string | null;
  totalQuantity: number;
  receivedGood: number;
  receivedDamaged: number;
  totalAmount: number | null;
  discount: number | null;
  shippingFee: number | null;
  grandTotal: number | null;
  costAllocation: "NONE" | "BY_VALUE";
  confirmedAt: string | null;
  receivedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  shortClosedAt: string | null;
  shortCloseNote: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  lines: ReceiptLine[];
  receivings: {
    receivingId: string;
    receivedAt: string;
    note: string | null;
    totalGood: number;
    totalDamaged: number;
    createdByName: string | null;
    lines: { lineId: string; skuCode: string; name: string; good: number; damaged: number }[];
  }[];
  costChanges: { skuId: string; skuCode: string; name: string; costBefore: number | null; costAfter: number; effectiveFrom: string }[];
  activity: { action: string; actorName: string | null; at: string }[];
}

export type ChannelType = "DIRECT" | "SHOPEE" | "TIKTOK_SHOP" | "WEBSITE" | "FACEBOOK_PAGE" | "ZALO" | "FILE_IMPORT";

export interface Channel {
  channelAccountId: string;
  channelType: ChannelType;
  name: string;
  defaultWarehouseId: string | null;
  status: string;
}

export type OrderStatus = "PENDING" | "SHIPPING" | "DELIVERED" | "COMPLETED" | "CANCELLED" | "RETURNING" | "RETURNED";
export type PaymentMethod = "COD" | "BANK_TRANSFER" | "DEPOSIT";
export type PaymentStatus = "UNPAID" | "DEPOSIT_RECEIVED" | "PAID" | "REFUNDED";
export type PaymentKind = "PAYMENT" | "REFUND";
export type PaymentChannel = "BANK_TRANSFER" | "CASH" | "COD" | "OTHER";

export interface PaymentRecord {
  paymentId: string;
  kind: PaymentKind;
  method: PaymentChannel;
  amount: number;
  reference: string | null;
  note: string | null;
  receivedAt: string;
  recordedBy: string | null;
  recordedByName: string | null;
  recordedAt: string;
}
export type Carrier = "SPX" | "GHN" | "GHTK" | "JT" | "VIETTEL_POST" | "AHAMOVE" | "SELF_DELIVERY" | "OTHER";

export interface CustomerFields {
  phone: string | null;
  name: string | null;
  province: string | null;
  district: string | null;
  ward: string | null;
  addressLine: string | null;
}

export interface OrderLine {
  lineId: string;
  lineNo: number;
  skuId: string;
  skuCode: string;
  name: string;
  kind: SkuKind;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  unitCost: number | null;
  returnedIntact: number | null;
  returnedDamaged: number | null;
}

export interface Order {
  orderId: string;
  code: string;
  channelAccountId: string;
  channelType: ChannelType;
  channelName: string;
  customerSource: string | null;
  warehouseId: string;
  warehouseName: string;
  assigneeUserId: string | null;
  assigneeName: string | null;
  customer: (CustomerFields & { customerId: string | null }) | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  shippingFee: number;
  surcharge: number;
  total: number;
  prepaid: number;
  codAmount: number;
  paidAmount: number;
  totalCost: number | null;
  grossProfit: number | null;
  note: string | null;
  carrier: Carrier | null;
  trackingCode: string | null;
  carrierFee: number | null;
  stockReserved: boolean;
  orderedAt: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  returningAt: string | null;
  returnedAt: string | null;
  lines: OrderLine[];
  history: { fromStatus: OrderStatus | null; toStatus: OrderStatus; note: string | null; changedAt: string; changedByName: string | null }[];
  nextStatuses: OrderStatus[];
  payments: PaymentRecord[];
}

export interface OrderSummary {
  orderId: string;
  code: string;
  channelType: ChannelType;
  channelName: string;
  customerName: string | null;
  customerPhone: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  total: number;
  codAmount: number;
  carrier: Carrier | null;
  trackingCode: string | null;
  itemCount: number;
  firstItemName: string | null;
  orderedAt: string;
  firstItemSkuCode: string | null;
  openIssueType: string | null;
  paidAmount: number;
}

export interface OrderCounts {
  byStatus: Partial<Record<OrderStatus, number>>;
  openIssues: number;
}

export interface Customer extends CustomerFields {
  customerId: string;
  orderCount: number;
  lastOrderAt: string | null;
}

export type IssueType = "THIEU_HANG" | "THIEU_GIA_VON" | "HOAN_THIEU_HANG" | "HANG_HOAN_QUA_HAN" | "CAN_HOAN_TIEN";

export interface Issue {
  issueId: string;
  type: IssueType;
  severity: "HIGH" | "MEDIUM" | "LOW";
  targetType: string;
  targetId: string;
  targetCode: string | null;
  description: string | null;
  status: "OPEN" | "CLOSED" | "IGNORED";
  firstSeenAt: string;
  lastSeenAt: string;
  seenCount: number;
  closedAt: string | null;
  resolutionNote: string | null;
}

export type StockCountStatus = "COUNTING" | "COMPLETED" | "CANCELLED";

export interface StockCountSummary {
  countId: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  status: StockCountStatus;
  note: string | null;
  countedSkus: number;
  diffSkus: number;
  diffUnits: number;
  createdByName: string | null;
  createdAt: string;
  closedAt: string | null;
}

export interface StockCount {
  summary: StockCountSummary;
  lines: {
    skuId: string;
    skuCode: string;
    name: string;
    productName: string | null;
    optionValues: string[];
    imageUrl: string | null;
    systemQty: number;
    countedQty: number;
    difference: number;
    note: string | null;
    adjustmentCode: string | null;
    countedAt: string;
  }[];
}

export interface BundlePart {
  skuId: string;
  skuCode: string;
  name: string;
  productName: string | null;
  optionValues: string[];
  quantity: number;
  onHand: number;
  reserved: number;
  available: number;
  coverage: number;
  unitCost: number | null;
}

export interface BundleSummary {
  skuId: string;
  skuCode: string;
  name: string;
  status: CatalogStatus;
  salePrice: number;
  versionNo: number;
  versionAt: string;
  components: BundlePart[];
  cost: number | null;
  available: number;
  limitingSkuCode: string | null;
  channelMappings: number;
  orderCount: number;
}

export interface BundleDetail {
  summary: BundleSummary;
  warehouses: { warehouseId: string; warehouseName: string; available: number; limitingSkuCode: string | null }[];
  versions: { versionNo: number; createdAt: string; createdByName: string | null; components: string[]; orderLines: number }[];
  orders: { orderId: string; code: string; status: OrderStatus; versionNo: number; quantity: number; lineTotal: number; createdAt: string }[];
}

export interface CustomerDetail extends CustomerFields {
  customerId: string;
  note: string | null;
  orderCount: number;
  lastOrderAt: string | null;
  createdAt: string;
  totalSpent: number;
  recentOrders: { orderId: string; code: string; status: OrderStatus; total: number; orderedAt: string }[];
}
