/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ClosureRecord } from '../types';
import { formatBs, formatUSD, formatDate } from '../utils/financial';
import { Printer, X, ShieldCheck } from 'lucide-react';

interface ExportModalProps {
  closure: ClosureRecord | null;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ closure, onClose }) => {
  if (!closure) return null;

  const b = closure.breakdown;
  const m = closure.matrix;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print-only-container">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 text-slate-100 relative shadow-2xl space-y-6 my-8 print-only-container">
        
        {/* Top Actions */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="w-5 h-5 text-purple-400" />
            <h3 className="text-base font-bold text-white">
              Comprobante Imprimible de Cuadre de Caja
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Exportar PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="bg-white text-slate-950 p-6 rounded-xl border border-slate-300 font-sans text-xs space-y-4 print:p-0 print:border-none">
          
          {/* Header */}
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">FV GRUPO</h1>
              <p className="text-[10px] font-bold text-slate-600 uppercase">
                COMPROBANTE OFICIAL DE CIERRE Y CUADRE DE CAJA
              </p>
            </div>
            <div className="text-right">
              <span className="font-mono text-sm font-black text-purple-900 block">
                RECIBO: {closure.receiptCode}
              </span>
              <span className="text-[10px] text-slate-500 block">
                {formatDate(closure.date)} - Turno {closure.shift.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-3 rounded border border-slate-200 text-[11px]">
            <div>
              <span className="text-slate-500 block">EMPRESA / SUCURSAL:</span>
              <strong className="text-slate-900">{closure.storeName}</strong> ({closure.networkName})
            </div>
            <div>
              <span className="text-slate-500 block">CAJERO RESPONSABLE:</span>
              <strong className="text-slate-900">{closure.cashierName}</strong> ({closure.registerNumber})
            </div>
            <div>
              <span className="text-slate-500 block">TASA DEL DÍA:</span>
              <strong className="text-slate-900">Bs. {closure.exchangeRate.toFixed(2)} / $</strong>
            </div>
            <div>
              <span className="text-slate-500 block">ESTADO AUDITORÍA:</span>
              <strong className="uppercase text-purple-900">{closure.status}</strong>
            </div>
          </div>

          {/* Table Breakdown */}
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-800 text-white font-bold uppercase text-[10px]">
                <th className="py-1.5 px-2 text-left">CONCEPTO</th>
                <th className="py-1.5 px-2 text-right">MONTO BS</th>
                <th className="py-1.5 px-2 text-right">MONTO $</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-1 px-2 font-bold">1. Venta POS del Día</td>
                <td className="py-1 px-2 text-right font-bold">{formatBs(b.ventaPosBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr>
                <td className="py-1 px-2">2. Efectivo (Bs)</td>
                <td className="py-1 px-2 text-right">{formatBs(b.efectivoBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr>
                <td className="py-1 px-2">3. Punto de Venta (Bs)</td>
                <td className="py-1 px-2 text-right">{formatBs(b.puntoBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr>
                <td className="py-1 px-2">4. Pago Móvil (Bs)</td>
                <td className="py-1 px-2 text-right">{formatBs(b.pagoMovilBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr className="bg-purple-100 font-bold">
                <td className="py-1 px-2">TOTAL BS RECAUDADO</td>
                <td className="py-1 px-2 text-right">{formatBs(m.totalBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="py-1 px-2">RESTANTE VENTA BS (Venta POS - Total Bs)</td>
                <td className="py-1 px-2 text-right">{formatBs(m.diferenciaBs)}</td>
                <td className="py-1 px-2 text-right">-</td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="py-1 px-2">CONVERSIÓN $ (Restante Bs / Tasa)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(m.conversionUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">5. Cashea ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.casheaUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">6. Zelle ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.zelleUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">7. PayPal ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.paypalUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">8. Binance USDT ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.binanceUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">9. Delivery ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.deliveryUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">10. Cruces con Oficina ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.crucesOficinaUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">11. $ Efectivo Físico</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.efectivoUSD)}</td>
              </tr>
              <tr className="bg-purple-100 font-bold">
                <td className="py-1 px-2">TOTAL DIVISAS RECAUDADO (5 a 11)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(m.totalUSD)}</td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="py-1 px-2">DIFERENCIA CONSOLIDADA DIVISAS ($)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(m.diferenciaConsolidadaUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">12. Dólares Pagados (+)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.dolaresPagadosUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">13. Pago Móvil Hechos (-)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.pagoMovilHechosUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">14. Dólares por Entregar (-)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.dolaresEntregarUSD)}</td>
              </tr>
              <tr>
                <td className="py-1 px-2">15. Deuda / Fiados (-)</td>
                <td className="py-1 px-2 text-right">-</td>
                <td className="py-1 px-2 text-right">{formatUSD(b.deudaUSD)}</td>
              </tr>
              <tr className="bg-amber-100 font-extrabold border-t-2 border-slate-800">
                <td className="py-1.5 px-2 uppercase">DIFERENCIA / TOTAL FINAL ($)</td>
                <td className="py-1.5 px-2 text-right">-</td>
                <td className="py-1.5 px-2 text-right text-sm">{formatUSD(m.diferenciaTotalFinalUSD)}</td>
              </tr>
            </tbody>
          </table>

          {/* Signatures */}
          <div className="pt-8 grid grid-cols-2 gap-8 text-center text-[10px] text-slate-600">
            <div className="border-t border-slate-400 pt-1">
              <span>FIRMA Y CEDULA DEL CAJERO</span>
            </div>
            <div className="border-t border-slate-400 pt-1">
              <span>FIRMA SUPERVISOR ADMINISTRATIVO</span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
