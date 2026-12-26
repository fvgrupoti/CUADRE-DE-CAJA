/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { POSBatch } from '../types';
import { formatBs } from '../utils/financial';
import {
  CreditCard,
  Plus,
  Trash2,
  Building,
  Hash,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

export const POPULAR_VENEZUELAN_BANKS = [
  'Banesco',
  'Banco de Venezuela (BDV)',
  'BBVA Provincial',
  'Banco Nacional de Crédito (BNC)',
  'Mercantil',
  'Bancamiga',
  'Banplus',
  'Banco Fondo Común (BFC)',
  'Banco Plaza',
  'Banco del Tesoro',
  'Bancaribe',
  '100% Banco',
  'Banco Exterior',
  'Otro Banco',
];

interface POSBatchBreakdownProps {
  batches: POSBatch[];
  onChange?: (updatedBatches: POSBatch[]) => void;
  readOnly?: boolean;
  className?: string;
  isCompact?: boolean;
}

export const POSBatchBreakdown: React.FC<POSBatchBreakdownProps> = ({
  batches,
  onChange,
  readOnly = false,
  className = '',
  isCompact = false,
}) => {
  const totalDebitoBs = batches.reduce((acc, b) => acc + (b.debitoBs || 0), 0);
  const totalCreditoBs = batches.reduce((acc, b) => acc + (b.creditoBs || 0), 0);
  const totalGeneralBs = batches.reduce((acc, b) => acc + (b.totalBs || 0), 0);

  const handleAddBatch = () => {
    if (readOnly || !onChange) return;
    const newBatch: POSBatch = {
      id: `batch-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      bankName: 'Banesco',
      lotNumber: '',
      debitoBs: 0,
      creditoBs: 0,
      totalBs: 0,
      notes: '',
      reconciled: false,
    };
    onChange([...batches, newBatch]);
  };

  const handleRemoveBatch = (index: number) => {
    if (readOnly || !onChange) return;
    const updated = batches.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleBatchFieldChange = (
    index: number,
    field: keyof POSBatch,
    value: string | number
  ) => {
    if (readOnly || !onChange) return;
    const updated = [...batches];
    const current = { ...updated[index] };

    if (field === 'debitoBs' || field === 'creditoBs') {
      const num = typeof value === 'string' ? parseFloat(value) || 0 : value;
      const safeNum = num < 0 ? 0 : num;
      if (field === 'debitoBs') {
        current.debitoBs = safeNum;
      } else {
        current.creditoBs = safeNum;
      }
      current.totalBs = (current.debitoBs || 0) + (current.creditoBs || 0);
    } else if (field === 'bankName') {
      current.bankName = String(value);
    } else if (field === 'lotNumber') {
      current.lotNumber = String(value);
    } else if (field === 'notes') {
      current.notes = String(value);
    }

    updated[index] = current;
    onChange(updated);
  };

  return (
    <div
      id="pos-batch-breakdown-container"
      className={`bg-slate-950/80 border border-slate-800/90 rounded-2xl p-4 text-xs space-y-3.5 ${className}`}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-slate-200 text-xs">
              Desglose de Lotes por Punto de Venta
            </h4>
            <p className="text-[11px] text-slate-400">
              Registro individual de lotes bancarios (Débito y Crédito en Bs.)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-slate-300 border border-slate-700">
            {batches.length} {batches.length === 1 ? 'Lote registrado' : 'Lotes registrados'}
          </span>

          {!readOnly && onChange && (
            <button
              id="btn-add-pos-batch"
              type="button"
              onClick={handleAddBatch}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-[11px] shadow-sm shadow-purple-600/30 transition-all hover:scale-[1.02] active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Agregar Punto / Lote</span>
            </button>
          )}
        </div>
      </div>

      {/* Batches Table / Form */}
      {batches.length === 0 ? (
        <div className="py-6 px-4 border border-dashed border-slate-800 rounded-xl text-center space-y-2">
          <CreditCard className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-400 text-xs">
            No se han desglosado lotes individuales de punto de venta aún.
          </p>
          {!readOnly && onChange && (
            <button
              type="button"
              onClick={handleAddBatch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 border border-purple-800 text-[11px] font-bold transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Presiona aquí para agregar el primer lote</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Batches List */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider">
                  <th className="py-2 px-2.5 font-bold">#</th>
                  <th className="py-2 px-2.5 font-bold">Banco Emisor del Punto</th>
                  <th className="py-2 px-2.5 font-bold">N° de Lote</th>
                  <th className="py-2 px-2.5 font-bold text-right">Débito (Bs.)</th>
                  <th className="py-2 px-2.5 font-bold text-right">Crédito (Bs.)</th>
                  <th className="py-2 px-2.5 font-bold text-right">Total Lote (Bs.)</th>
                  {!readOnly && <th className="py-2 px-2 text-center w-10">Acción</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900">
                {batches.map((batch, index) => {
                  const lotTotal = (batch.debitoBs || 0) + (batch.creditoBs || 0);

                  if (readOnly) {
                    return (
                      <tr key={batch.id || index} className="hover:bg-slate-900/50 transition-colors">
                        <td className="py-2.5 px-2.5 text-slate-500 font-mono font-bold text-[11px]">
                          {index + 1}
                        </td>
                        <td className="py-2.5 px-2.5 font-semibold text-slate-200">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                            <span>{batch.bankName || 'Banco no especificado'}</span>
                          </div>
                          {batch.notes && (
                            <span className="text-[10px] text-slate-500 block">
                              {batch.notes}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-purple-300 font-bold text-[11px]">
                          {batch.lotNumber ? `#${batch.lotNumber}` : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-slate-300">
                          {formatBs(batch.debitoBs || 0)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-slate-300">
                          {formatBs(batch.creditoBs || 0)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono font-bold text-emerald-400">
                          {formatBs(lotTotal)}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={batch.id || index}
                      className="bg-slate-900/40 hover:bg-slate-900/80 transition-colors"
                    >
                      {/* Index */}
                      <td className="py-2.5 px-2 text-slate-500 font-mono font-bold text-[11px] align-middle">
                        {index + 1}
                      </td>

                      {/* Banco Emisor */}
                      <td className="py-2 px-2 align-middle min-w-[150px]">
                        <div className="relative">
                          <select
                            id={`pos-bank-select-${index}`}
                            value={
                              POPULAR_VENEZUELAN_BANKS.includes(batch.bankName)
                                ? batch.bankName
                                : 'Otro Banco'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'Otro Banco') {
                                handleBatchFieldChange(index, 'bankName', 'Otro Banco');
                              } else {
                                handleBatchFieldChange(index, 'bankName', val);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
                          >
                            {POPULAR_VENEZUELAN_BANKS.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Custom bank input if 'Otro Banco' is selected or custom text exists */}
                        {(!POPULAR_VENEZUELAN_BANKS.includes(batch.bankName) ||
                          batch.bankName === 'Otro Banco') && (
                          <input
                            type="text"
                            value={batch.bankName === 'Otro Banco' ? '' : batch.bankName}
                            onChange={(e) =>
                              handleBatchFieldChange(index, 'bankName', e.target.value)
                            }
                            placeholder="Nombre del banco..."
                            className="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-slate-100 text-[11px] focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        )}
                      </td>

                      {/* Número de Lote */}
                      <td className="py-2 px-2 align-middle min-w-[110px]">
                        <div className="relative">
                          <span className="absolute left-2.5 top-1.5 font-mono text-purple-400 font-bold text-xs">
                            #
                          </span>
                          <input
                            id={`pos-lot-input-${index}`}
                            type="text"
                            value={batch.lotNumber}
                            onChange={(e) =>
                              handleBatchFieldChange(index, 'lotNumber', e.target.value)
                            }
                            placeholder="Ej. 0045"
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-6 pr-2 py-1.5 text-slate-100 font-mono font-bold text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </div>
                      </td>

                      {/* Monto Débito (Bs.) */}
                      <td className="py-2 px-2 align-middle min-w-[110px]">
                        <div className="relative">
                          <input
                            id={`pos-debito-input-${index}`}
                            type="number"
                            step="0.01"
                            min="0"
                            value={batch.debitoBs || ''}
                            onChange={(e) =>
                              handleBatchFieldChange(index, 'debitoBs', e.target.value)
                            }
                            placeholder="0,00"
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-right text-slate-100 font-mono font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </div>
                      </td>

                      {/* Monto Crédito (Bs.) */}
                      <td className="py-2 px-2 align-middle min-w-[110px]">
                        <div className="relative">
                          <input
                            id={`pos-credito-input-${index}`}
                            type="number"
                            step="0.01"
                            min="0"
                            value={batch.creditoBs || ''}
                            onChange={(e) =>
                              handleBatchFieldChange(index, 'creditoBs', e.target.value)
                            }
                            placeholder="0,00"
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-right text-slate-100 font-mono font-semibold text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </div>
                      </td>

                      {/* Total del Lote */}
                      <td className="py-2 px-2.5 align-middle text-right font-mono font-bold text-emerald-400 text-xs min-w-[110px]">
                        {formatBs(lotTotal)}
                      </td>

                      {/* Botón Eliminar */}
                      <td className="py-2 px-2 align-middle text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveBatch(index)}
                          title="Eliminar este lote"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals Summary Footbar */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-400">
              <Calculator className="w-4 h-4 text-purple-400" />
              <span className="font-bold text-slate-200">
                Suma Automática de Puntos:
              </span>
              <span className="text-[11px] text-slate-400">
                (Débito: <strong className="text-slate-300 font-mono">{formatBs(totalDebitoBs)}</strong> + Crédito: <strong className="text-slate-300 font-mono">{formatBs(totalCreditoBs)}</strong>)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-medium text-[11px]">
                Total Punto de Venta:
              </span>
              <span className="px-3 py-1 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-300 font-mono font-extrabold text-sm shadow-inner">
                {formatBs(totalGeneralBs)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
