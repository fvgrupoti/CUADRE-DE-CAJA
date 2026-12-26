/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { ClosureRecord, AuditedDayRecord, Network, Store, POSBatch } from '../types';
import { formatBs, formatUSD } from './financial';

export interface DayExcelExportParams {
  date: string;
  closures: ClosureRecord[];
  auditedRecord?: AuditedDayRecord | null;
  networks: Network[];
  stores: Store[];
  auditorName?: string;
  exchangeRate?: number;
}

/**
 * Generates and triggers download of the official multi-sheet Excel closure file:
 * Cierre_General_FV_GRUPO_YYYY-MM-DD.xlsx
 */
export function generateAndDownloadDailyExcel({
  date,
  closures,
  auditedRecord,
  networks,
  stores,
  auditorName = 'Auditor de Sistemas Financieros',
  exchangeRate,
}: DayExcelExportParams): string {
  const wb = XLSX.utils.book_new();

  // Filter closures strictly for this date
  const dayClosures = closures.filter((c) => c.date === date);
  const effectiveRate =
    exchangeRate ||
    (dayClosures.length > 0 ? dayClosures[0].exchangeRate : 62.5);

  // ==========================================
  // SHEET 1: RESUMEN GENERAL
  // ==========================================
  const totalVentaPOSBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.ventaPosBs || 0), 0);
  const totalEfectivoBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.efectivoBs || 0), 0);
  const totalPuntoBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.puntoBs || 0), 0);
  const totalPagoMovilBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.pagoMovilBs || 0), 0);
  const totalCuponBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.cuponBs || 0), 0);
  const totalRecaudadoBs = totalEfectivoBs + totalPuntoBs + totalPagoMovilBs + totalCuponBs;

  // Divisas $
  const totalCasheaUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.casheaUSD || 0), 0);
  const totalZelleUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.zelleUSD || 0), 0);
  const totalPaypalUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.paypalUSD || 0), 0);
  const totalBinanceUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.binanceUSD || 0), 0);
  const totalDeliveryUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.deliveryUSD || 0), 0);
  const totalCrucesUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.crucesOficinaUSD || 0), 0);
  const totalEfectivoUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.efectivoUSD || 0), 0);
  const totalDivisasUSD =
    totalCasheaUSD +
    totalZelleUSD +
    totalPaypalUSD +
    totalBinanceUSD +
    totalDeliveryUSD +
    totalCrucesUSD +
    totalEfectivoUSD;

  // Additional Lines $
  const totalDolaresPagadosUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.dolaresPagadosUSD || 0), 0);
  const totalPagoMovilHechosUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.pagoMovilHechosUSD || 0), 0);
  const totalDolaresEntregarUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.dolaresEntregarUSD || 0), 0);
  const totalDeudaUSD = dayClosures.reduce((acc, c) => acc + (c.breakdown.deudaUSD || 0), 0);

  // Consolidated differences
  const totalDiferenciaUSD = dayClosures.reduce(
    (acc, c) => acc + (c.matrix?.diferenciaTotalFinalUSD || 0),
    0
  );

  const confirmedCount = dayClosures.filter((c) => c.status === 'confirmado').length;
  const pendingCount = dayClosures.filter((c) => c.status === 'pendiente').length;

  const summaryRows: any[][] = [
    ['FV GRUPO - CONGLOMERADO EMPRESARIAL'],
    ['INFORME OFICIAL DE CIERRE DIARIO Y AUDITORÍA DE TESORERÍA'],
    ['========================================================================'],
    ['FECHA DE JORNADA:', date],
    ['ESTADO DE LA JORNADA:', auditedRecord?.isAudited ? 'JORNADA AUDITADA Y CERRADA DEFINITIVAMENTE' : 'JORNADA EN PROCESO DE REVISIÓN'],
    ['AUDITOR RESPONSABLE:', auditedRecord?.auditedBy || auditorName],
    ['FECHA / HORA AUDITORÍA:', auditedRecord?.auditedAt ? new Date(auditedRecord.auditedAt).toLocaleString('es-VE') : new Date().toLocaleString('es-VE')],
    ['TASA CAMBIARIA OFICIAL:', `Bs. ${effectiveRate.toFixed(2)} por USD`],
    ['TOTAL CAJAS PROCESADAS:', dayClosures.length, `(Confirmadas: ${confirmedCount}, Pendientes: ${pendingCount})`],
    [],
    ['--- 1. RESUMEN CONSOLIDADO DE RECAUDACIÓN Y VENTAS ---'],
    ['CONCEPTO', 'MONTO EN BOLÍVARES (Bs.)', 'EQUIVALENTE EN USD ($)', 'OBSERVACIONES'],
    ['1. Venta Teórica POS (Total Facturado)', totalVentaPOSBs, totalVentaPOSBs / effectiveRate, 'Venta fiscal declarada en POS'],
    ['2. Recaudación en Efectivo Bs.', totalEfectivoBs, totalEfectivoBs / effectiveRate, 'Arqueo físico en Bolívares'],
    ['3. Puntos de Venta (Tarjetas Débito/Crédito)', totalPuntoBs, totalPuntoBs / effectiveRate, 'Lotes conciliados de datáfonos'],
    ['4. Pago Móvil Recibido', totalPagoMovilBs, totalPagoMovilBs / effectiveRate, 'Transferencias P2P/P2C confirmadas'],
    ['5. Cupón / Vale Bs.', totalCuponBs, totalCuponBs / effectiveRate, 'Cupones y vales recibidos'],
    ['TOTAL RECAUDADO EN BOLÍVARES (2+3+4+5)', totalRecaudadoBs, totalRecaudadoBs / effectiveRate, 'Total ingresos moneda nacional'],
    ['DIFERENCIA MONEDA NACIONAL (Total Bs - POS)', totalRecaudadoBs - totalVentaPOSBs, (totalRecaudadoBs - totalVentaPOSBs) / effectiveRate, 'Diferencia trasladada a Divisas'],
    [],
    ['--- 2. RECAUDACIÓN EN DIVISAS, CANALES DIGITALES Y CRIPTO ($) ---'],
    ['CANAL DE PAGO', 'MONTO EN DÓLARES ($)', 'EQUIVALENTE EN Bs.', 'PARTICIPACIÓN'],
    ['5. Cashea $ (Financiamiento)', totalCasheaUSD, totalCasheaUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalCasheaUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['6. Zelle $ (Transferencia USA)', totalZelleUSD, totalZelleUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalZelleUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['7. PayPal $', totalPaypalUSD, totalPaypalUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalPaypalUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['8. Binance USDT $ (Cripto P2P)', totalBinanceUSD, totalBinanceUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalBinanceUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['9. Delivery $', totalDeliveryUSD, totalDeliveryUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalDeliveryUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['10. Cruces con Oficina $', totalCrucesUSD, totalCrucesUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalCrucesUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['11. Dólares en Efectivo ($ Físico)', totalEfectivoUSD, totalEfectivoUSD * effectiveRate, `${totalDivisasUSD > 0 ? ((totalEfectivoUSD / totalDivisasUSD) * 100).toFixed(1) : 0}%`],
    ['SUBTOTAL DIVISAS RECAUDADAS (5 a 11)', totalDivisasUSD, totalDivisasUSD * effectiveRate, '100.0%'],
    [],
    ['--- 3. AJUSTES, EGRESOS Y CUENTAS POR COBRAR ($) ---'],
    ['CONCEPTO', 'MONTO ($)', 'EQUIVALENTE Bs.', 'EFECTO CONTABLE'],
    ['12. Dólares Pagados $ (Vueltos/Gastos Caja)', totalDolaresPagadosUSD, totalDolaresPagadosUSD * effectiveRate, 'Suma a favor del cajero'],
    ['13. Pago Móvil Hechos $ (Egresos)', totalPagoMovilHechosUSD, totalPagoMovilHechosUSD * effectiveRate, 'Suma a favor del cajero'],
    ['14. Dólares por Entregar $ (Custodia)', totalDolaresEntregarUSD, totalDolaresEntregarUSD * effectiveRate, 'Suma a favor del cajero'],
    ['15. Deuda $ (Cuentas por Cobrar Clientes)', totalDeudaUSD, totalDeudaUSD * effectiveRate, 'Suma a favor del cajero'],
    [],
    ['--- 4. BALANCE NETO Y RESULTADO DE AUDITORÍA ---'],
    ['RESULTADO FINAL CONSOLIDADO ($):', totalDiferenciaUSD, `Bs. ${(totalDiferenciaUSD * effectiveRate).toFixed(2)}`],
    ['ESTADO DEL CUADRE GLOBAL:', Math.abs(totalDiferenciaUSD) < 0.05 ? 'CUADRADO / BALANCE EXACTO' : totalDiferenciaUSD > 0 ? `SOBRANTE (+${formatUSD(totalDiferenciaUSD)})` : `FALTANTE (${formatUSD(totalDiferenciaUSD)})`],
    [],
    ['--- 5. DESGLOSE POR RED EMPRESARIAL ---'],
    ['RED / UNIDAD DE NEGOCIO', 'TIENDAS ACTIVAS', 'VENTA POS (Bs.)', 'RECAUDADO Bs.', 'RECAUDADO USD ($)', 'DIFERENCIA FINAL ($)'],
  ];

  // Networks summary
  networks.forEach((net) => {
    const netClosures = dayClosures.filter((c) => c.networkId === net.id);
    const netVentaBs = netClosures.reduce((acc, c) => acc + (c.breakdown.ventaPosBs || 0), 0);
    const netRecBs = netClosures.reduce(
      (acc, c) => acc + (c.breakdown.efectivoBs || 0) + (c.breakdown.puntoBs || 0) + (c.breakdown.pagoMovilBs || 0),
      0
    );
    const netRecUSD = netClosures.reduce(
      (acc, c) =>
        acc +
        (c.breakdown.casheaUSD || 0) +
        (c.breakdown.zelleUSD || 0) +
        (c.breakdown.paypalUSD || 0) +
        (c.breakdown.binanceUSD || 0) +
        (c.breakdown.deliveryUSD || 0) +
        (c.breakdown.crucesOficinaUSD || 0) +
        (c.breakdown.efectivoUSD || 0),
      0
    );
    const netDifUSD = netClosures.reduce((acc, c) => acc + (c.matrix?.diferenciaTotalFinalUSD || 0), 0);

    summaryRows.push([
      net.name,
      netClosures.length,
      netVentaBs,
      netRecBs,
      netRecUSD,
      netDifUSD,
    ]);
  });

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 38 },
    { wch: 28 },
    { wch: 28 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen General');

  // ==========================================
  // SHEET 2: DETALLE POR CAJA
  // ==========================================
  const detailHeaders = [
    'N° Recibo',
    'Red',
    'Tienda / Empresa',
    'Caja',
    'Turno',
    'Cajero',
    'Estado Cierre',
    'Tasa (Bs/$)',
    '1. Venta POS (Bs)',
    '2. Efectivo (Bs)',
    '3. Punto Venta (Bs)',
    '4. Pago Móvil (Bs)',
    '5. Cupón / Vale (Bs)',
    'Total Bs (2+3+4+5)',
    'Diferencia Bs (Total Bs - POS)',
    'Equiv USD ($)',
    '6. Cashea ($)',
    '7. Zelle ($)',
    '8. PayPal ($)',
    '9. Binance USDT ($)',
    '10. Delivery ($)',
    '11. Cruces ($)',
    '12. Efectivo ($)',
    'Subtotal Divisas ($)',
    '13. Dólares Pagados ($)',
    '14. Pago Móvil Hechos ($)',
    '15. Dólares Entregar ($)',
    '16. Deuda ($)',
    'Diferencia Final ($)',
    'Estado Cuadre',
    'Confirmado Por',
    'Fecha Confirmación',
    'Notas del Cajero',
    'Notas Auditor',
  ];

  const detailRows: any[][] = [
    ['FV GRUPO - DETALLE EXHAUSTIVO DE CIERRES POR CAJA Y SUCURSAL'],
    [`FECHA: ${date} | TOTAL REGISTROS: ${dayClosures.length}`],
    [],
    detailHeaders,
  ];

  dayClosures.forEach((c) => {
    const b = c.breakdown;
    const m = c.matrix;
    detailRows.push([
      c.receiptCode,
      c.networkName,
      c.storeName,
      c.registerNumber,
      c.shift?.toUpperCase(),
      c.cashierName,
      c.status?.toUpperCase(),
      c.exchangeRate,
      b.ventaPosBs || 0,
      b.efectivoBs || 0,
      b.puntoBs || 0,
      b.pagoMovilBs || 0,
      b.cuponBs || 0,
      m?.totalBs || 0,
      m?.diferenciaBs || 0,
      m?.conversionUSD || 0,
      b.casheaUSD || 0,
      b.zelleUSD || 0,
      b.paypalUSD || 0,
      b.binanceUSD || 0,
      b.deliveryUSD || 0,
      b.crucesOficinaUSD || 0,
      b.efectivoUSD || 0,
      m?.totalUSD || 0,
      b.dolaresPagadosUSD || 0,
      b.pagoMovilHechosUSD || 0,
      b.dolaresEntregarUSD || 0,
      b.deudaUSD || 0,
      m?.diferenciaTotalFinalUSD || 0,
      m?.cuadreEstado?.toUpperCase(),
      c.confirmedBy || 'Pendiente',
      c.confirmedAt ? new Date(c.confirmedAt).toLocaleString('es-VE') : 'N/A',
      c.notes || '',
      c.adminNotes || '',
    ]);
  });

  const wsDetail = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetail['!cols'] = [
    { wch: 18 }, // Recibo
    { wch: 22 }, // Red
    { wch: 24 }, // Tienda
    { wch: 12 }, // Caja
    { wch: 12 }, // Turno
    { wch: 22 }, // Cajero
    { wch: 14 }, // Estado
    { wch: 12 }, // Tasa
    { wch: 16 }, // Venta POS
    { wch: 14 }, // Efectivo Bs
    { wch: 16 }, // Punto Bs
    { wch: 16 }, // Pago Movil Bs
    { wch: 16 }, // Total Bs
    { wch: 14 }, // Dif Bs
    { wch: 14 }, // Eq USD
    { wch: 14 }, // Cashea
    { wch: 14 }, // Zelle
    { wch: 14 }, // Paypal
    { wch: 16 }, // Binance
    { wch: 14 }, // Delivery
    { wch: 14 }, // Cruces
    { wch: 14 }, // Efectivo $
    { wch: 16 }, // Subtotal $
    { wch: 16 }, // Dol Pagados
    { wch: 16 }, // PM Hechos
    { wch: 16 }, // Dol Entregar
    { wch: 14 }, // Deuda
    { wch: 18 }, // Dif Final
    { wch: 14 }, // Cuadre
    { wch: 22 }, // Confirmado por
    { wch: 22 }, // Fecha conf
    { wch: 25 }, // Notas cajero
    { wch: 25 }, // Notas auditor
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Detalle por Caja');

  // ==========================================
  // SHEET 3: PUNTOS DE VENTA Y LOTES
  // ==========================================
  const posHeaders = [
    'Fecha',
    'Empresa / Sucursal',
    'Caja',
    'Turno',
    'Cajero Responsable',
    'Banco Emisor',
    'N° Lote',
    'Monto Débito (Bs.)',
    'Monto Crédito (Bs.)',
    'Total Lote (Bs.)',
    'Equivalente USD ($)',
    'Conciliado en Banco',
    'Código Recibo Cierre',
  ];

  const posRows: any[][] = [
    ['FV GRUPO - RELACIÓN DETALLADA DE LOTES DE PUNTOS DE VENTA (DATÁFONOS)'],
    [`FECHA: ${date} | TASA APLICADA: Bs. ${effectiveRate.toFixed(2)}`],
    [],
    posHeaders,
  ];

  let allBatchesCount = 0;
  let totalDebitoGlobal = 0;
  let totalCreditoGlobal = 0;
  let totalPOSGlobal = 0;

  dayClosures.forEach((c) => {
    const batches: POSBatch[] =
      c.posBatches || c.breakdown?.posBatches || [];
    
    if (batches.length > 0) {
      batches.forEach((b) => {
        allBatchesCount++;
        const deb = b.debitoBs || 0;
        const cred = b.creditoBs || 0;
        const tot = b.totalBs || deb + cred;
        totalDebitoGlobal += deb;
        totalCreditoGlobal += cred;
        totalPOSGlobal += tot;

        posRows.push([
          c.date,
          c.storeName,
          c.registerNumber,
          c.shift?.toUpperCase(),
          c.cashierName,
          b.bankName || 'No Especificado',
          b.lotNumber || 'S/N',
          deb,
          cred,
          tot,
          tot / effectiveRate,
          b.reconciled ? 'SÍ (CONCILIADO)' : 'PENDIENTE COTEJO',
          c.receiptCode,
        ]);
      });
    } else if ((c.breakdown?.puntoBs || 0) > 0) {
      // Fallback if point of sale was registered without detailed batch breakdown
      allBatchesCount++;
      const tot = c.breakdown.puntoBs;
      totalPOSGlobal += tot;
      posRows.push([
        c.date,
        c.storeName,
        c.registerNumber,
        c.shift?.toUpperCase(),
        c.cashierName,
        'Lote Consolidado General',
        'N/D',
        0,
        0,
        tot,
        tot / effectiveRate,
        'REGISTRADO GLOBAL',
        c.receiptCode,
      ]);
    }
  });

  posRows.push([]);
  posRows.push([
    'TOTALES GENERALES:',
    `${allBatchesCount} Lotes Procesados`,
    '',
    '',
    '',
    '',
    '',
    totalDebitoGlobal,
    totalCreditoGlobal,
    totalPOSGlobal,
    totalPOSGlobal / effectiveRate,
    '',
    '',
  ]);

  const wsPOS = XLSX.utils.aoa_to_sheet(posRows);
  wsPOS['!cols'] = [
    { wch: 12 }, // Fecha
    { wch: 24 }, // Sucursal
    { wch: 10 }, // Caja
    { wch: 12 }, // Turno
    { wch: 22 }, // Cajero
    { wch: 22 }, // Banco
    { wch: 14 }, // Lote
    { wch: 18 }, // Debito
    { wch: 18 }, // Credito
    { wch: 18 }, // Total
    { wch: 18 }, // Eq USD
    { wch: 18 }, // Conciliado
    { wch: 20 }, // Recibo
  ];
  XLSX.utils.book_append_sheet(wb, wsPOS, 'Puntos de Venta y Lotes');

  // ==========================================
  // SHEET 4: BITÁCORA DE AUDITORÍA
  // ==========================================
  const auditHeaders = [
    'ID Evento',
    'Fecha / Hora Evento',
    'N° Recibo Cierre',
    'Sucursal',
    'Caja',
    'Auditor / Usuario Actuante',
    'Motivo / Justificación Registrada',
    'Detalles de Modificaciones y Valores',
  ];

  const auditRows: any[][] = [
    ['FV GRUPO - BITÁCORA INMUTABLE DE AUDITORÍA Y AJUSTES DE CIERRE'],
    [`FECHA DE JORNADA AUDITADA: ${date}`],
    [],
    auditHeaders,
  ];

  let auditEntriesCount = 0;
  dayClosures.forEach((c) => {
    if (c.auditLog && c.auditLog.length > 0) {
      c.auditLog.forEach((log) => {
        auditEntriesCount++;
        auditRows.push([
          log.id,
          new Date(log.timestamp).toLocaleString('es-VE'),
          c.receiptCode,
          c.storeName,
          c.registerNumber,
          log.adminName,
          log.reason,
          log.details || 'Ajuste general de cierre',
        ]);
      });
    }
  });

  if (auditEntriesCount === 0) {
    auditRows.push([
      'N/A',
      new Date().toLocaleString('es-VE'),
      'N/A',
      'Todas las sucursales',
      'N/A',
      auditorName,
      'Sin modificaciones manuales posteriores registradas. Todos los cierres fueron aprobados con sus valores declarados originales.',
      'Cierres limpios sin discrepancias auditadas.',
    ]);
  }

  const wsAudit = XLSX.utils.aoa_to_sheet(auditRows);
  wsAudit['!cols'] = [
    { wch: 22 }, // ID Evento
    { wch: 22 }, // Timestamp
    { wch: 18 }, // Recibo
    { wch: 24 }, // Sucursal
    { wch: 10 }, // Caja
    { wch: 24 }, // Auditor
    { wch: 35 }, // Motivo
    { wch: 50 }, // Detalles
  ];
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Bitácora de Auditoría');

  // Trigger File Download
  const filename = `Cierre_General_FV_GRUPO_${date}.xlsx`;
  XLSX.writeFile(wb, filename);

  return filename;
}
