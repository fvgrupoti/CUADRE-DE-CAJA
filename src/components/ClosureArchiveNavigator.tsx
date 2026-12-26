/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { Store, Network, AuditedDayRecord } from '../types';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Store as StoreIcon,
  Building2,
  Filter,
  Check,
  Lock,
  ShieldCheck,
  FileSpreadsheet,
  Download,
} from 'lucide-react';

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

interface ClosureArchiveNavigatorProps {
  selectedYear: number;
  selectedMonth: number; // 0-11
  selectedDay: number | null; // 1-31 or null for all
  selectedStoreId: string; // 'all' or store ID
  networks: Network[];
  stores: Store[];
  auditedDays?: AuditedDayRecord[];
  onYearChange: (year: number) => void;
  onMonthChange: (monthIndex: number) => void;
  onDayChange: (day: number | null) => void;
  onStoreChange: (storeId: string) => void;
  onOpenDayAuditModal?: (date: string) => void;
  onResetFilters?: () => void;
}

export const ClosureArchiveNavigator: React.FC<ClosureArchiveNavigatorProps> = ({
  selectedYear,
  selectedMonth,
  selectedDay,
  selectedStoreId,
  networks,
  stores,
  auditedDays = [],
  onYearChange,
  onMonthChange,
  onDayChange,
  onStoreChange,
  onOpenDayAuditModal,
  onResetFilters,
}) => {
  const daysContainerRef = useRef<HTMLDivElement>(null);

  // Calculate days in selected month
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Smooth scroll handler for days ribbon
  const handleScroll = (direction: 'left' | 'right') => {
    if (daysContainerRef.current) {
      const scrollAmount = direction === 'left' ? -240 : 240;
      daysContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  // Get network theme badge colors
  const getNetworkBadgeStyle = (networkId: string) => {
    const net = networks.find((n) => n.id === networkId);
    if (!net || !net.color) return 'bg-slate-800 text-slate-300 border-slate-700';
    if (net.color.includes('pink')) return 'bg-pink-950/80 text-pink-300 border-pink-500/40 hover:bg-pink-900';
    if (net.color.includes('purple')) return 'bg-purple-950/80 text-purple-300 border-purple-500/40 hover:bg-purple-900';
    if (net.color.includes('emerald')) return 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900';
    return 'bg-slate-800 text-slate-300 border-slate-700';
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-5">
      
      {/* 1. NAVEGACIÓN Y SELECCIÓN POR MESES & AÑO */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <CalendarIcon className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              1. Selección por Mes del Año
            </h3>
          </div>

          {/* Selector de Año */}
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1 rounded-2xl border border-slate-800 text-xs">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Año:</span>
            <select
              value={selectedYear}
              onChange={(e) => onYearChange(parseInt(e.target.value))}
              className="bg-transparent font-black text-purple-400 focus:outline-none cursor-pointer"
            >
              {[2024, 2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr} className="bg-slate-900 text-white">
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Horizontal Month Buttons Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-slate-800">
          {MONTH_NAMES.map((monthName, index) => {
            const isSelected = selectedMonth === index;
            return (
              <button
                key={monthName}
                type="button"
                onClick={() => {
                  onMonthChange(index);
                  onDayChange(null); // Reset day filter when month changes
                }}
                className={`px-4 py-2 rounded-2xl font-black text-xs uppercase tracking-wider transition-all shrink-0 border ${
                  isSelected
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white border-purple-400 shadow-lg shadow-purple-600/30 scale-105'
                    : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                {monthName}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. NAVEGACIÓN DE DÍAS Y SLIDER HORIZONTAL */}
      <div className="space-y-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black text-slate-300 uppercase tracking-wider">
              2. Días de {MONTH_NAMES[selectedMonth]} {selectedYear}:
            </span>
            {selectedDay !== null && (
              <span className="px-2.5 py-0.5 rounded-md bg-purple-950/90 text-purple-300 border border-purple-500/30 text-[10px] font-bold">
                Día {selectedDay} Seleccionado
              </span>
            )}
          </div>

          {/* Navigation Controls & "Ver Todo el Mes" */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDayChange(null)}
              className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all border ${
                selectedDay === null
                  ? 'bg-purple-600 text-white border-purple-500 shadow'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              Ver Todo el Mes
            </button>

            {/* Scroll Slider Buttons */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors"
                title="Días Anteriores"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors"
                title="Días Siguientes"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Days Ribbon Container */}
        <div
          ref={daysContainerRef}
          className="flex items-center gap-2 overflow-x-auto py-1 scroll-smooth scrollbar-none"
        >
          {daysArray.map((dayNum) => {
            const isSelected = selectedDay === dayNum;
            // Get day of week abbreviation for context
            const dayDate = new Date(selectedYear, selectedMonth, dayNum);
            const dayName = dayDate.toLocaleDateString('es-VE', { weekday: 'short' });
            const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
            const isAuditedDay = auditedDays.some((d) => d.date === dateStr && d.isAudited);

            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => onDayChange(isSelected ? null : dayNum)}
                className={`flex flex-col items-center justify-center min-w-[56px] py-2 px-2 rounded-2xl transition-all shrink-0 border relative ${
                  isSelected
                    ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-600/30 font-black scale-105'
                    : isAuditedDay
                    ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900/80 font-bold'
                    : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                {isAuditedDay && (
                  <span
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center text-[9px] font-black shadow"
                    title="Jornada Auditada y Cerrada"
                  >
                    ✓
                  </span>
                )}
                <span className="text-[9px] uppercase tracking-wider font-semibold opacity-75">
                  {dayName}
                </span>
                <span className="text-sm font-black tracking-tight">{dayNum}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Audit Verification Callout */}
        {selectedDay !== null && onOpenDayAuditModal && (() => {
          const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`;
          const dayAudit = auditedDays.find((d) => d.date === dateStr && d.isAudited);

          return (
            <div className={`mt-2 p-3.5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-3 ${
              dayAudit
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-gradient-to-r from-purple-950/70 via-indigo-950/60 to-slate-950 border-purple-500/30 text-purple-200'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  dayAudit
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : 'bg-purple-500/20 text-purple-300 border-purple-400/40'
                }`}>
                  {dayAudit ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-xs text-white">
                      Jornada del {dateStr}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                      dayAudit
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                    }`}>
                      {dayAudit ? 'Jornada Auditada y Cerrada' : 'Pendiente Verificación Final'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {dayAudit
                      ? `Auditado por: ${dayAudit.auditedBy} • Respaldo Excel .xlsx disponible`
                      : 'Verifica y consolida los cierres del día con generación de respaldo Excel.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="btn-verificar-cerrar-jornada"
                onClick={() => onOpenDayAuditModal(dateStr)}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 shadow-lg ${
                  dayAudit
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-600/30'
                }`}
              >
                {dayAudit ? (
                  <>
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Ver Respaldo / Descargar Excel</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>🔒 VERIFICAR Y CERRAR JORNADA</span>
                  </>
                )}
              </button>
            </div>
          );
        })()}
      </div>

      {/* 3. FILTRADO AUTOMÁTICO POR TIENDAS EN BOTONERA */}
      <div className="space-y-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center text-pink-400">
              <StoreIcon className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              3. Botonera por Empresa / Puntos de Venta (Tiendas)
            </h3>
          </div>

          {onResetFilters && (selectedStoreId !== 'all' || selectedDay !== null) && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[11px] font-bold text-slate-400 hover:text-rose-400 transition-colors flex items-center gap-1"
            >
              Limpiar Filtros
            </button>
          )}
        </div>

        {/* Store Quick Access Button Grid (Botonera) */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Main "Todas las Tiendas" Button */}
          <button
            type="button"
            onClick={() => onStoreChange('all')}
            className={`px-4 py-2.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-2 border ${
              selectedStoreId === 'all'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white border-purple-400 shadow-lg shadow-purple-600/30 scale-105'
                : 'bg-slate-950/90 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Todas las Tiendas</span>
            {selectedStoreId === 'all' && <Check className="w-3.5 h-3.5" />}
          </button>

          {/* Quick Access Buttons for Each Store */}
          {stores.map((st) => {
            const isSelected = selectedStoreId === st.id;
            const netBadgeStyle = getNetworkBadgeStyle(st.networkId);

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onStoreChange(isSelected ? 'all' : st.id)}
                className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs transition-all flex items-center gap-2 border ${
                  isSelected
                    ? 'bg-purple-600 text-white border-purple-400 shadow-md shadow-purple-600/30 scale-105'
                    : `${netBadgeStyle}`
                }`}
              >
                <StoreIcon className="w-3.5 h-3.5 opacity-80" />
                <span>{st.name}</span>
                {isSelected && <Check className="w-3.5 h-3.5 ml-1" />}
              </button>
            );
          })}
        </div>
      </div>

    </div>
  );
};
