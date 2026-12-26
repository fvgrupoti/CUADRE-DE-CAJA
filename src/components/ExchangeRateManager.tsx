/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ExchangeRate } from '../types';
import { getTodayDateString, formatDate } from '../utils/financial';
import {
  TrendingUp,
  DollarSign,
  Calendar,
  Save,
  Clock,
  History,
  UserCheck,
} from 'lucide-react';

interface ExchangeRateManagerProps {
  exchangeRates: ExchangeRate[];
  todayRate: number;
  defaultAuthor?: string;
  onSaveRate: (date: string, rate: number, setBy?: string) => Promise<void>;
}

export const ExchangeRateManager: React.FC<ExchangeRateManagerProps> = ({
  exchangeRates,
  todayRate,
  defaultAuthor = 'Administrador Central',
  onSaveRate,
}) => {
  const [date, setDate] = useState<string>(getTodayDateString());
  const [rateInput, setRateInput] = useState<string>(todayRate.toString());
  const [adminName, setAdminName] = useState<string>(defaultAuthor);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(rateInput);
    if (!val || val <= 0) return;

    setIsSaving(true);
    setSuccessMsg('');
    try {
      await onSaveRate(date, val, adminName.trim());
      setSuccessMsg(`Tasa cambiaria fijada en Bs. ${val.toFixed(2)} / $ para el día ${formatDate(date)}.`);
    } catch (err) {
      console.error('Failed to save exchange rate:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Header Banner Bento Tile */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-13 h-13 rounded-2xl bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 shadow-lg">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">
              Gestión de Tasa Cambiaria ($ / Bs)
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              Configure la tasa oficial de conversión diaria utilizada en los cuadres contables de FV GRUPO.
            </p>
          </div>
        </div>

        {/* Current Rate Display Bento Card */}
        <div className="bg-slate-950/90 border border-emerald-500/40 px-5 py-3 rounded-2xl text-center shadow-inner">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Tasa Vigente Hoy ({formatDate(getTodayDateString())})
          </span>
          <span className="text-xl font-black text-emerald-400 tracking-tight">
            Bs. {todayRate.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 p-4 rounded-2xl text-xs font-bold shadow-lg animate-in fade-in duration-200">
          ✓ {successMsg}
        </div>
      )}

      {/* Main Rate Set Form Bento Tile */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
        <h3 className="text-xs font-black text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-emerald-400" />
          <span>Fijar o Actualizar Tasa Cambiaria</span>
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          
          {/* Fecha */}
          <div>
            <label className="block font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Fecha Efectiva:</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/80"
              required
            />
          </div>

          {/* Tasa Cambiaria */}
          <div>
            <label className="block font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-slate-400" />
              <span>Tasa en Bolívares (Bs. / $):</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 font-bold text-emerald-400">Bs.</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                placeholder="Ej. 62,50"
                className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl pl-11 pr-3.5 py-2.5 text-slate-100 font-black focus:outline-none focus:ring-2 focus:ring-emerald-500/80"
                required
              />
            </div>
          </div>

          {/* Nombre Administrador */}
          <div>
            <label className="block font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
              <span>Autorizado Por:</span>
            </label>
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Ej. Gerente de Finanzas"
              className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2.5 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/80"
              required
            />
          </div>

          <div className="sm:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-7 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 transition-all active:scale-95 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Guardando Tasa...' : 'Guardar y Aplicar Tasa'}</span>
            </button>
          </div>

        </form>
      </div>

      {/* Historical Rates Bento Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <History className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              Historial de Tasas Cambiarias
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800">
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Tasa Fija (Bs/$)</th>
                <th className="py-3 px-4">Fijada Por</th>
                <th className="py-3 px-4 text-right">Última Actualización</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {exchangeRates.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/50">
                  <td className="py-3 px-4 font-bold text-slate-100">
                    {formatDate(r.date)}
                  </td>
                  <td className="py-3 px-4 font-black text-emerald-400 font-mono text-sm">
                    Bs. {r.rate.toLocaleString('es-VE', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {r.setBy}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-500 text-[11px]">
                    {new Date(r.updatedAt).toLocaleString('es-VE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
