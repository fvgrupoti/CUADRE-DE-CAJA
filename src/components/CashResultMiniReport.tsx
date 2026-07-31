/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ClosureRecord, Store, Network } from '../types';
import { formatBs, formatUSD, formatDate, getTodayDateString } from '../utils/financial';
import {
  FileText,
  Calendar,
  User,
  Clock,
  Building2,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Filter,
  Printer,
  Download,
  Eye,
  X,
  Search,
  Scale,
} from 'lucide-react';

interface CashResultMiniReportProps {
  closures: ClosureRecord[];
  stores?: Store[];
  networks?: Network[];
  onOpenClosure?: (closure: ClosureRecord) => void;
}

export const CashResultMiniReport: React.FC<CashResultMiniReportProps> = ({
  closures,
  stores = [],
  networks = [],
  onOpenClosure,
}) => {
  // Filter mode: 'single' (by day) or 'range' (date range)
  const [filterMode, setFilterMode] = useState<'single' | 'range'>('single');
  
  // Single date filter
  const [singleDate, setSingleDate] = useState<string>(getTodayDateString());

  // Date range filter
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7); // Default last 7 days
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState<string>(getTodayDateString());

  // Quick preset filter
  const [preset, setPreset] = useState<'hoy' | 'ayer' | 'semana' | 'mes' | 'todos'>('hoy');

  // Result state filter: 'all' | 'faltante' | 'sobrante' | 'perfecto'
  const [resultFilter, setResultFilter] = useState<'all' | 'faltante' | 'sobrante' | 'perfecto'>('all');

  // Store filter
  const [selectedStoreId, setSelectedStoreId] = useState<string>('all');

  // Search filter (cajero or store)
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Handle Quick Presets
  const applyPreset = (p: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todos') => {
    setPreset(p);
    const today = new Date();
    const todayStr = getTodayDateString();

    if (p === 'hoy') {
      setFilterMode('single');
      setSingleDate(todayStr);
    } else if (p === 'ayer') {
      setFilterMode('single');
      const yer = new Date();
      yer.setDate(today.getDate() - 1);
      setSingleDate(yer.toISOString().split('T')[0]);
    } else if (p === 'semana') {
      setFilterMode('range');
      const wAgo = new Date();
      wAgo.setDate(today.getDate() - 7);
      setStartDate(wAgo.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (p === 'mes') {
      setFilterMode('range');
      const mStart = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(mStart.toISOString().split('T')[0]);
      setEndDate(todayStr);
    } else if (p === 'todos') {
      setFilterMode('range');
      setStartDate('');
      setEndDate('');
    }
  };

  // Filter closures strictly to CONFIRMED closures ('status === confirmado')
  const confirmedClosures = closures.filter((c) => c.status === 'confirmado');

  // Apply active date & store filters
  const filteredClosures = confirmedClosures.filter((c) => {
    // Store filter
    if (selectedStoreId !== 'all' && c.storeId !== selectedStoreId) return false;

    // Result status filter
    if (resultFilter !== 'all') {
      if (resultFilter === 'faltante' && c.matrix.cuadreEstado !== 'faltante') return false;
      if (resultFilter === 'sobrante' && c.matrix.cuadreEstado !== 'sobrante') return false;
      if (resultFilter === 'perfecto' && c.matrix.cuadreEstado !== 'perfecto') return false;
    }

    // Date filtering logic
    if (filterMode === 'single') {
      if (singleDate && c.date !== singleDate) return false;
    } else {
      if (startDate && c.date < startDate) return false;
      if (endDate && c.date > endDate) return false;
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCashier = (c.cashierName || '').toLowerCase().includes(q);
      const matchStore = (c.storeName || '').toLowerCase().includes(q);
      const matchReceipt = (c.receiptCode || '').toLowerCase().includes(q);
      if (!matchCashier && !matchStore && !matchReceipt) return false;
    }

    return true;
  });

  // Calculate Summary metrics
  const totalCount = filteredClosures.length;
  
  const totalSobranteUSD = filteredClosures
    .filter((c) => c.matrix.cuadreEstado === 'sobrante')
    .reduce((acc, c) => acc + (c.matrix.diferenciaTotalFinalUSD || 0), 0);

  const totalFaltanteUSD = filteredClosures
    .filter((c) => c.matrix.cuadreEstado === 'faltante')
    .reduce((acc, c) => acc + Math.abs(c.matrix.diferenciaTotalFinalUSD || 0), 0);

  const totalNetBalanceUSD = filteredClosures.reduce(
    (acc, c) => acc + (c.matrix.diferenciaTotalFinalUSD || 0),
    0
  );

  const countCuadrados = filteredClosures.filter((c) => c.matrix.cuadreEstado === 'perfecto').length;
  const countSobrantes = filteredClosures.filter((c) => c.matrix.cuadreEstado === 'sobrante').length;
  const countFaltantes = filteredClosures.filter((c) => c.matrix.cuadreEstado === 'faltante').length;

  // CSV Export Handler
  const handleExportCSV = () => {
    if (filteredClosures.length === 0) return;

    const headers = ['Fecha', 'Turno', 'Cajero', 'Empresa/Tienda', 'Caja', 'Tasa (Bs)', 'Resultado ($)', 'Resultado (Bs)', 'Estado Cuadre'];
    const rows = filteredClosures.map((c) => {
      const rate = c.exchangeRate || 1;
      const diffUSD = c.matrix?.diferenciaTotalFinalUSD || 0;
      const diffBs = diffUSD * rate;
      const state = c.matrix?.cuadreEstado || 'perfecto';

      return [
        c.date,
        (c.shift || '').toUpperCase(),
        `"${(c.cashierName || '').replace(/"/g, '""')}"`,
        `"${(c.storeName || '').replace(/"/g, '""')}"`,
        `"${(c.registerNumber || '').replace(/"/g, '""')}"`,
        rate,
        diffUSD.toFixed(2),
        diffBs.toFixed(2),
        state.toUpperCase(),
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `mini_reporte_resultado_cajas_${getTodayDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden space-y-0">
      
      {/* Top Header */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 border-b border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/20 shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                Mini Reporte de Resultado de Cajas
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                {totalCount} Cuadre(s) Confirmado(s)
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Consolidado de resultados (Faltantes y Sobrantes) proveniente de auditorías de caja confirmadas.
            </p>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filteredClosures.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition-colors disabled:opacity-40"
            title="Exportar a CSV"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Exportar CSV</span>
          </button>

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 transition-all"
            title="Imprimir Mini Reporte"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 bg-slate-950/80 border-b border-slate-800 space-y-3 text-xs">
        
        {/* Quick Date Presets Row & Filter Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          
          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => {
                setFilterMode('single');
                if (!singleDate) setSingleDate(getTodayDateString());
              }}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                filterMode === 'single'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Por Día Especifico
            </button>
            <button
              onClick={() => setFilterMode('range')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                filterMode === 'range'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rango de Fechas
            </button>
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 font-bold text-[10px] uppercase mr-1">Rápido:</span>
            {[
              { id: 'hoy', label: 'Hoy' },
              { id: 'ayer', label: 'Ayer' },
              { id: 'semana', label: 'Últimos 7 Días' },
              { id: 'mes', label: 'Este Mes' },
              { id: 'todos', label: 'Todos' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id as any)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  preset === p.id
                    ? 'bg-slate-800 text-purple-300 border border-purple-500/50'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inputs Filter Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          
          {/* Date Selector based on mode */}
          {filterMode === 'single' ? (
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Fecha del Día:
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-purple-400 absolute left-2.5 top-2.5" />
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => {
                    setSingleDate(e.target.value);
                    setPreset('todos');
                  }}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-2.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          ) : (
            <div className="col-span-1 sm:col-span-2 grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Fecha Desde:
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPreset('todos');
                  }}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Fecha Hasta:
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPreset('todos');
                  }}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {/* Result Status Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Estado de Resultado:
            </label>
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value as any)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="all">Todos los Resultados</option>
              <option value="faltante">Solo FALTANTES (-)</option>
              <option value="sobrante">Solo SOBRANTES (+)</option>
              <option value="perfecto">Solo CUADRADOS ($0.00)</option>
            </select>
          </div>

          {/* Store Filter */}
          {stores.length > 0 && (
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                Empresa / Tienda:
              </label>
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="all">Todas las Tiendas</option>
                {stores.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Search Cashier / Receipt */}
          <div className={stores.length === 0 ? '' : 'sm:col-span-2 md:col-span-1'}>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
              Buscar Cajero / Código:
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nombre de cajero..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-2.5 py-1.5 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

        </div>
      </div>

      {/* Metric Summaries for current selection */}
      <div className="p-4 bg-slate-900 border-b border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        
        {/* Total Confirmed */}
        <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800/80">
          <span className="text-[10px] text-slate-400 font-bold uppercase block">
            Cierres Confirmados
          </span>
          <div className="text-xl font-black text-white mt-0.5">
            {totalCount}
          </div>
          <span className="text-[10px] text-slate-500 block">
            {countCuadrados} Cuadrados | {countSobrantes} Sobrantes | {countFaltantes} Faltantes
          </span>
        </div>

        {/* Total Sobrantes */}
        <div className="bg-amber-950/30 p-3 rounded-2xl border border-amber-500/30">
          <span className="text-[10px] text-amber-400 font-bold uppercase block flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-amber-400" /> Total Sobrantes (+)
          </span>
          <div className="text-xl font-black text-amber-300 mt-0.5">
            +{formatUSD(totalSobranteUSD)}
          </div>
          <span className="text-[10px] text-amber-500/80 block">
            Suma de excedentes reportados
          </span>
        </div>

        {/* Total Faltantes */}
        <div className="bg-rose-950/30 p-3 rounded-2xl border border-rose-500/30">
          <span className="text-[10px] text-rose-400 font-bold uppercase block flex items-center gap-1">
            <TrendingDown className="w-3 h-3 text-rose-400" /> Total Faltantes (-)
          </span>
          <div className="text-xl font-black text-rose-300 mt-0.5">
            -{formatUSD(totalFaltanteUSD)}
          </div>
          <span className="text-[10px] text-rose-500/80 block">
            Suma de faltantes detectados
          </span>
        </div>

        {/* Net Balance */}
        <div className="bg-purple-950/30 p-3 rounded-2xl border border-purple-500/30">
          <span className="text-[10px] text-purple-300 font-bold uppercase block">
            Balance Neto del Rango
          </span>
          <div className={`text-xl font-black mt-0.5 ${
            totalNetBalanceUSD > 0
              ? 'text-amber-300'
              : totalNetBalanceUSD < 0
              ? 'text-rose-400'
              : 'text-emerald-300'
          }`}>
            {totalNetBalanceUSD > 0 ? `+${formatUSD(totalNetBalanceUSD)}` : formatUSD(totalNetBalanceUSD)}
          </div>
          <span className="text-[10px] text-purple-400/80 block">
            {totalNetBalanceUSD >= 0 ? 'Excedente acumulado' : 'Déficit acumulado'}
          </span>
        </div>

      </div>

      {/* Table Renglón Mini Report View */}
      <div className="overflow-x-auto">
        {filteredClosures.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-2">
            <FileText className="w-10 h-10 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              No existen cuadres de caja confirmados para los criterios seleccionados.
            </p>
            <p className="text-xs text-slate-500">
              Pruebe cambiando la fecha, seleccionando otro rango o ajustando los filtros de búsqueda.
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse font-sans">
            <thead>
              <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider text-[11px] border-b border-slate-800">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">FECHA</th>
                <th className="py-3 px-4">TURNO</th>
                <th className="py-3 px-4">NOMBRE CAJERO</th>
                <th className="py-3 px-4">EMPRESA / SUCURSAL</th>
                <th className="py-3 px-4 text-right">TASA (Bs)</th>
                <th className="py-3 px-4 text-center">MONTO DEL RESULTADO (FALTANTE / SOBRANTE)</th>
                <th className="py-3 px-4 text-center">ESTADO RECORD</th>
                <th className="py-3 px-4 text-right">DETALLES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {filteredClosures.map((closure, idx) => {
                const m = closure.matrix;
                const isPerfect = m.cuadreEstado === 'perfecto';
                const isSurplus = m.cuadreEstado === 'sobrante';
                const isDeficit = m.cuadreEstado === 'faltante';

                const diffUSD = m.diferenciaTotalFinalUSD;
                const diffBs = diffUSD * (closure.exchangeRate || 1);

                return (
                  <tr
                    key={closure.id}
                    className="hover:bg-slate-800/60 transition-colors group"
                  >
                    {/* Index */}
                    <td className="py-3 px-4 text-center font-mono text-slate-500 text-[11px] font-bold">
                      {idx + 1}
                    </td>

                    {/* FECHA */}
                    <td className="py-3 px-4 font-mono font-bold text-slate-100 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        <span>{formatDate(closure.date)}</span>
                      </div>
                    </td>

                    {/* TURNO */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 border ${
                        closure.shift === 'mañana'
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                          : closure.shift === 'tarde'
                          ? 'bg-indigo-950/80 text-indigo-300 border-indigo-800/60'
                          : closure.shift === 'noche'
                          ? 'bg-purple-950/80 text-purple-300 border-purple-800/60'
                          : 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                      }`}>
                        <Clock className="w-3 h-3" />
                        {closure.shift}
                      </span>
                    </td>

                    {/* NOMBRE CAJERO */}
                    <td className="py-3 px-4 font-bold text-slate-100 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-purple-400 font-black text-[11px]">
                          {closure.cashierName ? closure.cashierName.charAt(0).toUpperCase() : 'C'}
                        </div>
                        <div>
                          <span className="block text-slate-100 font-extrabold">{closure.cashierName}</span>
                          <span className="block text-[10px] font-mono text-slate-400">{closure.registerNumber}</span>
                        </div>
                      </div>
                    </td>

                    {/* EMPRESA / SUCURSAL */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-bold text-white block">{closure.storeName}</span>
                      <span className="text-[10px] text-slate-400 block">{closure.networkName} • {closure.receiptCode}</span>
                    </td>

                    {/* TASA BS */}
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                      {(closure.exchangeRate || 0).toFixed(2)}
                    </td>

                    {/* MONTO DEL RESULTADO (FALTANTE O SOBRANTE) */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <div className="inline-block text-center">
                        {isPerfect ? (
                          <span className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-950 text-emerald-300 border border-emerald-800 inline-flex items-center gap-1.5 shadow-sm">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            CUADRADO ($0,00)
                          </span>
                        ) : isSurplus ? (
                          <span className="px-3 py-1.5 rounded-xl text-xs font-black bg-amber-950 text-amber-200 border border-amber-600/80 inline-flex items-center gap-1.5 shadow-md shadow-amber-950/50">
                            <TrendingUp className="w-4 h-4 text-amber-400" />
                            SOBRANTE: +{formatUSD(diffUSD)}
                            <span className="text-[10px] font-normal text-amber-300/80 ml-1 pl-1 border-l border-amber-600/40">
                              (+{formatBs(diffBs)})
                            </span>
                          </span>
                        ) : (
                          <span className="px-3 py-1.5 rounded-xl text-xs font-black bg-rose-950 text-rose-200 border border-rose-600/80 inline-flex items-center gap-1.5 shadow-md shadow-rose-950/50">
                            <AlertTriangle className="w-4 h-4 text-rose-400" />
                            FALTANTE: {formatUSD(diffUSD)}
                            <span className="text-[10px] font-normal text-rose-300/80 ml-1 pl-1 border-l border-rose-600/40">
                              ({formatBs(diffBs)})
                            </span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* ESTADO RECORD */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        Confirmado
                      </span>
                      {closure.confirmedBy && (
                        <span className="block text-[9px] text-slate-400 font-mono mt-0.5">
                          Por: {closure.confirmedBy}
                        </span>
                      )}
                    </td>

                    {/* ACCIONES */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {onOpenClosure && (
                        <button
                          onClick={() => onOpenClosure(closure)}
                          className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 border border-purple-500/40 text-xs font-bold transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver Matriz</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Mini Report Footer Note */}
      <div className="p-3 bg-slate-950 border-t border-slate-800 text-[10px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span className="italic">
          * Mini reporte de resultados filtrado exclusivamente para cierres auditados y confirmados.
        </span>
        <div className="font-mono font-bold text-slate-300">
          TOTAL REGISTROS VISIBLES: {filteredClosures.length} DE {confirmedClosures.length} CONFIRMADOS
        </div>
      </div>

    </div>
  );
};
