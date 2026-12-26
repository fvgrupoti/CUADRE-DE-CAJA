/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PaymentBreakdown, CalculatedMatrix, OdooPaymentLine } from '../types';

/**
 * Round to 2 decimal places using integer cents to avoid IEEE-754 drift.
 */
export function roundCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the exact mathematical closure matrix following FV GRUPO financial model rules.
 */
export function calculateClosureMatrix(
  breakdown: PaymentBreakdown,
  exchangeRate: number
): CalculatedMatrix {
  const rate = Number.isFinite(exchangeRate) && exchangeRate > 0 ? exchangeRate : 1;

  // 1. VENTA DEL DÍA (Sistema POS en Bs)
  const ventaPos = roundCents(breakdown.ventaPosBs || 0);

  // 2, 3, 4. Ingresos en Bolívares
  const efectivoBs = roundCents(breakdown.efectivoBs || 0);
  const puntoBs = roundCents(breakdown.puntoBs || 0);
  const pagoMovilBs = roundCents(breakdown.pagoMovilBs || 0);

  // TOTAL BS = EFECTIVO + PUNTO DE VENTA + PAGO MOVIL
  const totalBs = roundCents(efectivoBs + puntoBs + pagoMovilBs);

  // RESTANTE VENTA BS = VENTA DEL DÍA - TOTAL BS
  const restanteVentaBs = roundCents(ventaPos - totalBs);

  // DIFERENCIA / RESTANTE BS POR CUBRIR
  const diferenciaBs = restanteVentaBs;

  // CONVERSIÓN A $ ($) = MONTO RESTANTE BS / TASA CAMBIARIA DEL DÍA
  const conversionUSD = roundCents(restanteVentaBs / rate);

  // 5 a 11. Ingresos en Divisas ($)
  const cashea = roundCents(breakdown.casheaUSD || 0);
  const zelle = roundCents(breakdown.zelleUSD || 0);
  const paypal = roundCents(breakdown.paypalUSD || 0);
  const binance = roundCents(breakdown.binanceUSD || 0);
  const delivery = roundCents(breakdown.deliveryUSD || 0);
  const cruces = roundCents(breakdown.crucesOficinaUSD || 0);
  const efectivoUSD = roundCents(breakdown.efectivoUSD || 0);

  // TOTAL $ = CASHEA + ZELLE + PAYPAL + BINANCE + DELIVERY + CRUCES CON OFICINA + $ EFECTIVO
  const totalUSD = roundCents(
    cashea + zelle + paypal + binance + delivery + cruces + efectivoUSD
  );

  // DIFERENCIA CONSOLIDADA DIVISAS ($) = TOTAL $ - CONVERSIÓN A $
  const diferenciaConsolidadaUSD = roundCents(totalUSD - conversionUSD);

  // 12 a 15. Renglones Adicionales y Egresos ($)
  // Regla financiera: Dólares Pagados (+) SUMA, Pago Móvil Hechos (-) RESTA, Dólares por Entregar (-) RESTA, Deuda (-) RESTA
  const dolaresPagados = roundCents(breakdown.dolaresPagadosUSD || 0);
  const pagoMovilHechos = roundCents(breakdown.pagoMovilHechosUSD || 0);
  const dolaresEntregar = roundCents(breakdown.dolaresEntregarUSD || 0);
  const deuda = roundCents(breakdown.deudaUSD || 0);

  // DIFERENCIA / TOTAL FINAL ($) = DIFERENCIA CONSOLIDADA DIVISAS ($) + DOLARES PAGADOS - PAGO MOVIL HECHOS - DOLARES POR ENTREGAR - DEUDA
  const roundedFinalUSD = roundCents(
    diferenciaConsolidadaUSD + dolaresPagados - pagoMovilHechos - dolaresEntregar - deuda
  );

  let cuadreEstado: 'perfecto' | 'sobrante' | 'faltante' = 'perfecto';
  if (roundedFinalUSD > 0.009) {
    cuadreEstado = 'sobrante';
  } else if (roundedFinalUSD < -0.009) {
    cuadreEstado = 'faltante';
  }

  return {
    totalBs,
    diferenciaBs,
    conversionUSD,
    totalUSD,
    diferenciaConsolidadaUSD,
    diferenciaTotalFinalUSD: roundedFinalUSD,
    cuadreEstado,
  };
}

/**
 * Format currency in Bolívares (Venezuela style: Bs. 1.250,50)
 */
export function formatBs(amount: number | undefined | null): string {
  const val = amount || 0;
  const formatted = new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
  return `Bs. ${formatted}`;
}

/**
 * Format currency in US Dollars ($ 125,00 or $ 125.00)
 */
export function formatUSD(amount: number | undefined | null): string {
  const val = amount || 0;
  const formatted = new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
  return `$ ${formatted}`;
}

/**
 * Format date nicely (e.g. 2026-07-27 -> 27/07/2026)
 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Format a Date object into local YYYY-MM-DD (avoids UTC shift issues in UTC-4).
 */
export function formatLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Helper to get today's date YYYY-MM-DD in local timezone
 */
export function getTodayDateString(): string {
  return formatLocalDateString(new Date());
}

/**
 * Helper to get a date N days ago in local YYYY-MM-DD
 */
export function getDaysAgoDateString(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatLocalDateString(d);
}

/**
 * Helper to get the first day of the current month in local YYYY-MM-DD
 */
export function getMonthStartDateString(): string {
  const d = new Date();
  return formatLocalDateString(new Date(d.getFullYear(), d.getMonth(), 1));
}

/**
 * Sanitize a single CSV cell against CSV Formula Injection and properly quote it.
 */
export function sanitizeCSVCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Download a UTF-8 BOM CSV file safely using Blob URLs.
 */
export function downloadSafeCSV(
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>,
  filename: string
): void {
  const headerLine = headers.map((h) => sanitizeCSVCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCSVCell(cell)).join(','));
  const csvContent = [headerLine, ...dataLines].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Recalculates per-method and consolidated reconciliation totals for an Odoo POS session.
 */
export function calculateOdooReconciliation(
  rawLines: Array<{
    paymentMethodId: number;
    paymentMethodName: string;
    paymentCount: number;
    expectedUSD: number;
    expectedBs: number;
    declaredUSD?: number;
    declaredBs?: number;
    notes?: string;
  }>
): {
  lines: OdooPaymentLine[];
  impliedRate: number;
  totalExpectedUSD: number;
  totalExpectedBs: number;
  totalDeclaredUSD: number;
  totalDeclaredBs: number;
  totalDifferenceUSD: number;
  totalDifferenceBs: number;
  cuadreEstado: 'perfecto' | 'sobrante' | 'faltante';
} {
  let totalExpectedUSD = 0;
  let totalExpectedBs = 0;
  let totalDeclaredUSD = 0;
  let totalDeclaredBs = 0;

  const lines: OdooPaymentLine[] = rawLines.map((line) => {
    const expectedUSD = roundCents(line.expectedUSD || 0);
    const expectedBs = roundCents(line.expectedBs || 0);
    const declaredUSD = roundCents(line.declaredUSD ?? 0);
    const declaredBs = roundCents(line.declaredBs ?? 0);
    const differenceUSD = roundCents(declaredUSD - expectedUSD);
    const differenceBs = roundCents(declaredBs - expectedBs);

    let lineStatus: 'cuadrado' | 'sobrante' | 'faltante' = 'cuadrado';
    if (differenceUSD > 0.009 || (Math.abs(differenceUSD) <= 0.009 && differenceBs > 0.5)) {
      lineStatus = 'sobrante';
    } else if (differenceUSD < -0.009 || (Math.abs(differenceUSD) <= 0.009 && differenceBs < -0.5)) {
      lineStatus = 'faltante';
    }

    totalExpectedUSD = roundCents(totalExpectedUSD + expectedUSD);
    totalExpectedBs = roundCents(totalExpectedBs + expectedBs);
    totalDeclaredUSD = roundCents(totalDeclaredUSD + declaredUSD);
    totalDeclaredBs = roundCents(totalDeclaredBs + declaredBs);

    return {
      paymentMethodId: line.paymentMethodId,
      paymentMethodName: line.paymentMethodName,
      paymentCount: line.paymentCount || 0,
      expectedUSD,
      expectedBs,
      declaredUSD,
      declaredBs,
      differenceUSD,
      differenceBs,
      lineStatus,
      notes: line.notes,
    };
  });

  const totalDifferenceUSD = roundCents(totalDeclaredUSD - totalExpectedUSD);
  const totalDifferenceBs = roundCents(totalDeclaredBs - totalExpectedBs);
  const impliedRate =
    Math.abs(totalExpectedUSD) > 0.01
      ? roundCents(Math.abs(totalExpectedBs / totalExpectedUSD))
      : 0;

  let cuadreEstado: 'perfecto' | 'sobrante' | 'faltante' = 'perfecto';
  if (totalDifferenceUSD > 0.009) {
    cuadreEstado = 'sobrante';
  } else if (totalDifferenceUSD < -0.009) {
    cuadreEstado = 'faltante';
  }

  return {
    lines,
    impliedRate,
    totalExpectedUSD,
    totalExpectedBs,
    totalDeclaredUSD,
    totalDeclaredBs,
    totalDifferenceUSD,
    totalDifferenceBs,
    cuadreEstado,
  };
}

/**
 * Helper to generate receipt tracking code
 */
export function generateReceiptCode(storeName: string): string {
  const today = getTodayDateString().replace(/-/g, '');
  const randomNum = Math.floor(100 + Math.random() * 900);
  const prefix = storeName
    ? storeName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3)
    : 'FV';
  return `${prefix}-${today}-${randomNum}`;
}
