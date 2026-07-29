/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PaymentBreakdown, CalculatedMatrix } from '../types';

/**
 * Calculates the exact mathematical closure matrix following FV GRUPO financial model rules.
 */
export function calculateClosureMatrix(
  breakdown: PaymentBreakdown,
  exchangeRate: number
): CalculatedMatrix {
  const rate = exchangeRate > 0 ? exchangeRate : 1;

  // 1. VENTA DEL DÍA (Sistema POS en Bs)
  const ventaPos = breakdown.ventaPosBs || 0;

  // 2, 3, 4. Ingresos en Bolívares
  const efectivoBs = breakdown.efectivoBs || 0;
  const puntoBs = breakdown.puntoBs || 0;
  const pagoMovilBs = breakdown.pagoMovilBs || 0;

  // TOTAL BS = EFECTIVO + PUNTO DE VENTA + PAGO MOVIL
  const totalBs = efectivoBs + puntoBs + pagoMovilBs;

  // RESTANTE VENTA BS = VENTA DEL DÍA - EFECTIVO BS - PUNTO BS - PAGO MOVIL BS
  const restanteVentaBs = ventaPos - efectivoBs - puntoBs - pagoMovilBs;

  // DIFERENCIA / RESTANTE BS POR CUBRIR
  const diferenciaBs = restanteVentaBs;

  // CONVERSIÓN A $ ($) = MONTO RESTANTE BS / TASA CAMBIARIA DEL DÍA
  const conversionUSD = restanteVentaBs / rate;

  // 5 a 11. Ingresos en Divisas ($)
  const cashea = breakdown.casheaUSD || 0;
  const zelle = breakdown.zelleUSD || 0;
  const paypal = breakdown.paypalUSD || 0;
  const binance = breakdown.binanceUSD || 0;
  const delivery = breakdown.deliveryUSD || 0;
  const cruces = breakdown.crucesOficinaUSD || 0;
  const efectivoUSD = breakdown.efectivoUSD || 0;

  // TOTAL $ = CASHEA + ZELLE + PAYPAL + BINANCE + DELIVERY + CRUCES CON OFICINA + $ EFECTIVO
  const totalUSD = cashea + zelle + paypal + binance + delivery + cruces + efectivoUSD;

  // DIFERENCIA CONSOLIDADA DIVISAS ($) = TOTAL $ - CONVERSIÓN A $
  const diferenciaConsolidadaUSD = totalUSD - conversionUSD;

  // 12 a 15. Renglones Adicionales y Egresos ($)
  // Regla financiera: Dólares Pagados (+) SUMA, Pago Móvil Hechos (-) RESTA, Dólares por Entregar (-) RESTA, Deuda (-) RESTA
  const dolaresPagados = breakdown.dolaresPagadosUSD || 0;
  const pagoMovilHechos = breakdown.pagoMovilHechosUSD || 0;
  const dolaresEntregar = breakdown.dolaresEntregarUSD || 0;
  const deuda = breakdown.deudaUSD || 0;

  // DIFERENCIA / TOTAL FINAL ($) = DIFERENCIA CONSOLIDADA DIVISAS ($) + DOLARES PAGADOS - PAGO MOVIL HECHOS - DOLARES POR ENTREGAR - DEUDA
  const diferenciaTotalFinalUSD =
    diferenciaConsolidadaUSD + dolaresPagados - pagoMovilHechos - dolaresEntregar - deuda;

  const roundedFinalUSD = Math.round(diferenciaTotalFinalUSD * 100) / 100;

  let cuadreEstado: 'perfecto' | 'sobrante' | 'faltante' = 'perfecto';
  if (roundedFinalUSD > 0.009) {
    cuadreEstado = 'sobrante';
  } else if (roundedFinalUSD < -0.009) {
    cuadreEstado = 'faltante';
  }

  return {
    totalBs: Math.round(totalBs * 100) / 100,
    diferenciaBs: Math.round(diferenciaBs * 100) / 100,
    conversionUSD: Math.round(conversionUSD * 100) / 100,
    totalUSD: Math.round(totalUSD * 100) / 100,
    diferenciaConsolidadaUSD: Math.round(diferenciaConsolidadaUSD * 100) / 100,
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
 * Helper to get today's date YYYY-MM-DD
 */
export function getTodayDateString(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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
