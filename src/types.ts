/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole = 'cajero' | 'admin' | 'master';

export type ClosureStatus = 'pendiente' | 'confirmado' | 'rechazado';

export type ShiftType = 'mañana' | 'tarde' | 'noche' | 'completo';

export interface Network {
  id: string;
  name: string;
  description?: string;
  color?: string;
  order: number;
  createdAt: string;
}

export interface Store {
  id: string;
  name: string;
  networkId: string;
  address?: string;
  active: boolean;
  createdAt: string;
}

export interface POSBatch {
  id: string;
  bankName: string;         // E.g. "Banesco", "Banco de Venezuela", "BBVA Provincial", "BNC", "Mercantil", "Bancamiga"
  lotNumber: string;        // Número de lote de cierre del punto de venta
  debitoBs: number;         // Monto en Débito (Bs.)
  creditoBs: number;        // Monto en Crédito (Bs.)
  totalBs: number;          // debitoBs + creditoBs
  notes?: string;           // Nota opcional / terminal
  reconciled?: boolean;     // Estado de conciliación con extracto bancario
}

export interface PaymentBreakdown {
  // SECCIÓN BOLÍVARES (BS)
  ventaPosBs: number;       // 1. VENTA DEL DÍA (Sistema POS)
  efectivoBs: number;       // 2. EFECTIVO Bs
  puntoBs: number;          // 3. PUNTO DE VENTA Bs (Total de lotes)
  pagoMovilBs: number;      // 4. PAGO MOVIL Bs
  cuponBs?: number;         // 5. CUPÓN / VALE Bs (Aparte e independiente)
  posBatches?: POSBatch[];  // Desglose detallado de lotes por punto/banco

  // SECCIÓN DIVISAS ($)
  casheaUSD: number;        // 5. CASHEA $
  zelleUSD: number;         // 6. ZELLE $
  paypalUSD: number;        // 7. PAYPAL $
  binanceUSD: number;       // 8. BINANCE (USDT) $
  deliveryUSD: number;      // 9. DELIVERY $
  crucesOficinaUSD: number; // 10. CRUCES CON OFICINA $
  efectivoUSD: number;      // 11. $ EFECTIVO $

  // RENGLONES ADICIONALES ($)
  dolaresPagadosUSD: number;   // 12. DOLARES PAGADOS $ (Vueltos/Egresos)
  pagoMovilHechosUSD: number;  // 13. PAGO MOVIL HECHOS $ equiv
  dolaresEntregarUSD: number;  // 14. DOLARE POR ENTREGAR $ (a custodiar)
  deudaUSD: number;            // 15. DEUDA $ (cuentas por cobrar)
}

export interface CalculatedMatrix {
  totalBs: number;                     // 2+3+4
  diferenciaBs: number;                // Restante Venta Bs = Venta POS - Total Bs
  conversionUSD: number;               // Restante Venta Bs / Tasa
  totalUSD: number;                    // Suma de divisas 5 a 11
  diferenciaConsolidadaUSD: number;    // Total USD - Conversion USD
  diferenciaTotalFinalUSD: number;     // Dif Consolidada + 12 - 13 - 14 - 15
  cuadreEstado: 'perfecto' | 'sobrante' | 'faltante';
}

export interface AdminUser {
  id: string;
  fullName: string;
  pin?: string;
  role: 'master' | 'admin' | 'cajero';
  roleDescription?: string;
  storeId?: string;
  active: boolean;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  role: UserRole;
  roleDescription?: string;
  storeId?: string;
}

export interface ClosureAuditEntry {
  id: string;
  adminId?: string;
  adminName: string;
  timestamp: string;
  reason: string;
  details?: string;
}

export interface ClosureRecord {
  id: string;
  receiptCode: string;       // E.g., FV-20260727-001
  date: string;              // YYYY-MM-DD
  networkId: string;
  networkName: string;
  storeId: string;
  storeName: string;
  registerNumber: string;    // E.g. "Caja 01"
  cashierName: string;
  shift: ShiftType;
  exchangeRate: number;      // Tasa Cambiaria del día en Bs/$
  breakdown: PaymentBreakdown;
  posBatches?: POSBatch[];   // Desglose de puntos de venta vinculado al cierre
  matrix: CalculatedMatrix;
  notes?: string;
  status: ClosureStatus;
  createdAt: string;
  confirmedAt?: string;
  confirmedBy?: string;
  confirmedByAdminId?: string;
  adminNotes?: string;
  auditLog?: ClosureAuditEntry[];
}

export interface ExchangeRate {
  id: string;
  date: string; // YYYY-MM-DD
  rate: number; // Bs per USD
  setBy: string;
  updatedAt: string;
}

export interface ReportFilter {
  startDate: string;
  endDate: string;
  networkId: string; // 'all' or specific network ID
  storeId: string;   // 'all' or specific store ID
  status: 'all' | ClosureStatus;
}

export interface AppSettings {
  adminPin?: string;
  defaultExchangeRate: number;
}

// -------------------------------------------------------------
// ODOO POS INTEGRATION & LINE-BY-LINE RECONCILIATION TYPES
// -------------------------------------------------------------

export interface OdooPaymentLine {
  paymentMethodId: number;
  paymentMethodName: string;
  paymentCount: number;
  expectedUSD: number;
  expectedBs: number;
  declaredUSD: number;
  declaredBs: number;
  differenceUSD: number;
  differenceBs: number;
  lineStatus: 'cuadrado' | 'sobrante' | 'faltante';
  notes?: string;
}

export interface OdooSessionRecord {
  id: string;
  odooSessionId: number;
  sessionName: string;
  companyId?: number;
  companyName: string;
  posConfigName: string;
  cashierName: string;
  date: string;
  startAt?: string;
  stopAt?: string;
  odooState: string;
  impliedRate: number;
  lines: OdooPaymentLine[];
  totalExpectedUSD: number;
  totalExpectedBs: number;
  totalDeclaredUSD: number;
  totalDeclaredBs: number;
  totalDifferenceUSD: number;
  totalDifferenceBs: number;
  reconciliationStatus: 'pendiente' | 'conciliado';
  cuadreEstado: 'perfecto' | 'sobrante' | 'faltante';
  source: 'api' | 'webhook' | 'demo';
  syncedAt: string;
  reconciledAt?: string;
  reconciledBy?: string;
  adminNotes?: string;
}

export interface OdooConfig {
  enabled: boolean;
  url: string;
  database: string;
  username: string;
  bsAmountField: string;
  companyIds?: number[];
  hasApiKey?: boolean;
  hasWebhookSecret?: boolean;
  lastSyncAt?: string;
}

export interface OdooConfigUpdate {
  enabled?: boolean;
  url?: string;
  database?: string;
  username?: string;
  apiKey?: string;
  bsAmountField?: string;
  companyIds?: number[];
  webhookSecret?: string;
}

export interface AuditedDayRecord {
  date: string; // YYYY-MM-DD
  isAudited: boolean;
  auditedAt: string; // ISO string
  auditedBy: string;
  auditorId?: string;
  auditorRole?: 'master' | 'admin';
  totalClosures: number;
  totalVentaPOSBs: number;
  totalRecaudadoBs: number;
  totalRecaudadoUSD: number;
  totalDiferenciaUSD: number;
  notes?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
}
