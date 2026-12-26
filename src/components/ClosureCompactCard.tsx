/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ClosureRecord, UserRole } from '../types';
import { formatDate, formatUSD, formatBs } from '../utils/financial';
import {
  CheckCircle2,
  Clock,
  Eye,
  Printer,
  Trash2,
} from 'lucide-react';

interface ClosureCompactCardProps {
  closure: ClosureRecord;
  userRole: UserRole;
  onOpenClosure: (closure: ClosureRecord) => void;
  onPrintClosure?: (closure: ClosureRecord) => void;
  onDeleteClosure?: (closureId: string) => void;
}

export const ClosureCompactCard: React.FC<ClosureCompactCardProps> = ({
  closure,
  userRole,
  onOpenClosure,
  onPrintClosure,
  onDeleteClosure,
}) => {
  const isConfirmed = closure.status === 'confirmado';
  const isPrivileged = userRole === 'admin' || userRole === 'master';

  // Format creation time
  const formattedTime = closure.createdAt
    ? new Date(closure.createdAt).toLocaleTimeString('es-VE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : '';

  return (
    <div
      onClick={() => onOpenClosure(closure)}
      className="bg-slate-900/90 border border-slate-800/90 hover:border-purple-500/50 rounded-3xl p-5 shadow-xl hover:shadow-purple-500/10 transition-all duration-300 cursor-pointer group flex flex-col justify-between space-y-4 relative overflow-hidden"
    >
      {/* Top Bar: Store & Network */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-950/80 text-purple-300 border border-purple-500/30">
              {closure.networkName}
            </span>
            <span className="font-mono text-[10px] font-bold text-slate-400">
              {closure.receiptCode}
            </span>
          </div>
          <h4 className="text-sm font-black text-white tracking-tight group-hover:text-purple-300 transition-colors">
            {closure.storeName}
          </h4>
        </div>

        {/* Status Badge */}
        {isConfirmed ? (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0 flex items-center gap-1 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Consolidado / Aprobado
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0 flex items-center gap-1 shadow-sm animate-pulse">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            Pendiente por Confirmar
          </span>
        )}
      </div>

      {/* Middle Section: Register & Cashier + Date/Time */}
      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-950/80 rounded-2xl p-3 border border-slate-800/60">
        <div>
          <span className="text-[10px] font-bold text-slate-500 block uppercase">Caja y Cajero:</span>
          <span className="font-extrabold text-slate-200 block truncate">
            {closure.registerNumber} - {closure.cashierName}
          </span>
        </div>
        <div>
          <span className="text-[10px] font-bold text-slate-500 block uppercase">Fecha y Hora:</span>
          <span className="font-extrabold text-slate-200 block truncate">
            {formatDate(closure.date)} {formattedTime ? `(${formattedTime})` : ''}
          </span>
        </div>
      </div>

      {/* Admin specific totals preview (if privileged) or blind prompt (if cashier) */}
      {isPrivileged ? (
        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800/60">
          <div className="space-x-1">
            <span className="text-[10px] text-slate-400 font-semibold">Venta POS:</span>
            <span className="font-extrabold text-amber-300">{formatBs(closure.breakdown.ventaPosBs)}</span>
          </div>
          <div className="space-x-1">
            <span className="text-[10px] text-slate-400 font-semibold">Total USD:</span>
            <span className="font-black text-indigo-300">{formatUSD(closure.matrix.totalUSD)}</span>
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-slate-400 font-medium italic pt-1 border-t border-slate-800/60 flex items-center justify-between">
          <span>Turno {closure.shift}</span>
          <span className="text-purple-400 text-[10px] uppercase font-bold">Captura Ciega Guardada</span>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-1 gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenClosure(closure);
          }}
          className="w-full py-2 px-3 rounded-xl bg-purple-600/20 hover:bg-purple-600 text-purple-200 hover:text-white border border-purple-500/40 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 group-hover:bg-purple-600 group-hover:text-white shadow-md"
        >
          <Eye className="w-4 h-4" />
          <span>Abrir Cierre</span>
        </button>

        {isPrivileged && (
          <div className="flex items-center gap-1.5 shrink-0">
            {onPrintClosure && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPrintClosure(closure);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                title="Imprimir Voucher"
              >
                <Printer className="w-4 h-4" />
              </button>
            )}
            {onDeleteClosure && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`¿Eliminar la declaración ${closure.receiptCode}?`)) {
                    onDeleteClosure(closure.id);
                  }
                }}
                className="p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60 transition-colors"
                title="Eliminar Registro"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
