/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Network, Store, ClosureRecord } from '../types';
import {
  formatBs,
  formatUSD,
  getTodayDateString,
  getDaysAgoDateString,
  getMonthStartDateString,
  downloadSafeCSV,
} from '../utils/financial';
import { CashResultMiniReport } from './CashResultMiniReport';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  BarChart3,
  PieChart as PieChartIcon,
  Building2,
  Store as StoreIcon,
  Calendar,
  Download,
  Printer,
  TrendingUp,
  FileText,
  DollarSign,
  Layers,
  Filter,
  Scale,
} from 'lucide-react';

interface ReportsModuleProps {
  networks: Network[];
  stores: Store[];
  closures: ClosureRecord[];
  onPrintReport?: (title: string, data: any) => void;
}

export const ReportsModule: React.FC<ReportsModuleProps> = ({
  networks,
  stores,
  closures,
  onPrintReport,
}) => {
  // Active View Tab: 'consolidado' | 'redes' | 'tiendas' | 'mini-cajas'
  const [activeReportTab, setActiveReportTab] = useState<
    'consolidado' | 'redes' | 'tiendas' | 'mini-cajas'
  >('consolidado');

  // Date Range Quick Selectors (local timezone)
  const [rangeType, setRangeType] = useState<'hoy' | 'semana' | 'mes' | 'custom'>('mes');
  const [startDate, setStartDate] = useState<string>(() => getMonthStartDateString());
  const [endDate, setEndDate] = useState<string>(getTodayDateString());
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmado' | 'pendiente'>('all');

  // Filter closures by date range and status
  const filteredClosures = closures.filter((c) => {
    if (statusFilter === 'all') {
      if (c.status !== 'confirmado' && c.status !== 'pendiente') return false;
    } else if (c.status !== statusFilter) {
      return false;
    }
    if (startDate && c.date < startDate) return false;
    if (endDate && c.date > endDate) return false;
    return true;
  });

  // Handle Quick Date preset changes (local timezone)
  const handlePresetChange = (preset: 'hoy' | 'semana' | 'mes' | 'custom') => {
    setRangeType(preset);
    const todayStr = getTodayDateString();

    if (preset === 'hoy') {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'semana') {
      setStartDate(getDaysAgoDateString(7));
      setEndDate(todayStr);
    } else if (preset === 'mes') {
      setStartDate(getMonthStartDateString());
      setEndDate(todayStr);
    }
  };

  // --- AGGREGATION CALCULATIONS ---

  // 1. CONSOLIDATED GLOBALS
  const totalVentaPosBs = filteredClosures.reduce((sum, c) => sum + (c.breakdown.ventaPosBs || 0), 0);
  const totalEfectivoBs = filteredClosures.reduce((sum, c) => sum + (c.breakdown.efectivoBs || 0), 0);
  const totalPuntoBs = filteredClosures.reduce((sum, c) => sum + (c.breakdown.puntoBs || 0), 0);
  const totalPagoMovilBs = filteredClosures.reduce((sum, c) => sum + (c.breakdown.pagoMovilBs || 0), 0);
  const totalRecaudadoBs = totalEfectivoBs + totalPuntoBs + totalPagoMovilBs;

  const totalCasheaUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.casheaUSD || 0), 0);
  const totalZelleUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.zelleUSD || 0), 0);
  const totalPaypalUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.paypalUSD || 0), 0);
  const totalBinanceUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.binanceUSD || 0), 0);
  const totalDeliveryUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.deliveryUSD || 0), 0);
  const totalCrucesUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.crucesOficinaUSD || 0), 0);
  const totalEfectivoUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.efectivoUSD || 0), 0);
  const totalRecaudadoUSD =
    totalCasheaUSD +
    totalZelleUSD +
    totalPaypalUSD +
    totalBinanceUSD +
    totalDeliveryUSD +
    totalCrucesUSD +
    totalEfectivoUSD;

  const totalDolaresPagadosUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.dolaresPagadosUSD || 0), 0);
  const totalPagoMovilHechosUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.pagoMovilHechosUSD || 0), 0);
  const totalDolaresEntregarUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.dolaresEntregarUSD || 0), 0);
  const totalDeudaUSD = filteredClosures.reduce((sum, c) => sum + (c.breakdown.deudaUSD || 0), 0);

  const netDifferenceUSD = filteredClosures.reduce(
    (sum, c) => sum + (c.matrix.diferenciaTotalFinalUSD || 0),
    0
  );

  // 2. NETWORK AGGREGATIONS
  const networkDataMap = networks.map((net) => {
    const netClosures = filteredClosures.filter((c) => c.networkId === net.id);
    const ventaPos = netClosures.reduce((s, c) => s + (c.breakdown.ventaPosBs || 0), 0);
    const totalBs = netClosures.reduce((s, c) => s + (c.matrix.totalBs || 0), 0);
    const totalUSD = netClosures.reduce((s, c) => s + (c.matrix.totalUSD || 0), 0);
    const diffUSD = netClosures.reduce((s, c) => s + (c.matrix.diferenciaTotalFinalUSD || 0), 0);

    return {
      id: net.id,
      name: net.name,
      closuresCount: netClosures.length,
      ventaPos,
      totalBs,
      totalUSD,
      diffUSD,
    };
  });

  // 3. STORE AGGREGATIONS
  const storeDataMap = stores.map((st) => {
    const stClosures = filteredClosures.filter((c) => c.storeId === st.id);
    const net = networks.find((n) => n.id === st.networkId);
    const ventaPos = stClosures.reduce((s, c) => s + (c.breakdown.ventaPosBs || 0), 0);
    const totalBs = stClosures.reduce((s, c) => s + (c.matrix.totalBs || 0), 0);
    const totalUSD = stClosures.reduce((s, c) => s + (c.matrix.totalUSD || 0), 0);
    const diffUSD = stClosures.reduce((s, c) => s + (c.matrix.diferenciaTotalFinalUSD || 0), 0);

    return {
      id: st.id,
      name: st.name,
      networkName: net?.name || '',
      closuresCount: stClosures.length,
      ventaPos,
      totalBs,
      totalUSD,
      diffUSD,
    };
  });

  // RECHARTS PIE CHART DATA FOR PAYMENT METHODS ($ Equivalent)
  const paymentMethodPieData = [
    { name: '$ Efectivo', value: totalEfectivoUSD, color: '#a855f7' },
    { name: 'Zelle $', value: totalZelleUSD, color: '#3b82f6' },
    { name: 'Cashea $', value: totalCasheaUSD, color: '#ec4899' },
    { name: 'Binance USDT', value: totalBinanceUSD, color: '#f59e0b' },
    { name: 'PayPal $', value: totalPaypalUSD, color: '#06b6d4' },
    { name: 'Delivery / Cruces $', value: totalDeliveryUSD + totalCrucesUSD, color: '#10b981' },
  ].filter((item) => item.value > 0);

  // RECHARTS BAR CHART DATA FOR NETWORKS
  const networkBarData = networkDataMap.map((n) => ({
    name: n.name.replace('RED DE ', '').replace('GRUPO ', ''),
    'Recaudación USD ($)': n.totalUSD,
    'Diferencia Cuadre ($)': n.diffUSD,
  }));

  // CSV EXPORT GENERATOR (UTF-8 BOM + escaped + formula-injection safe)
  const exportToCSV = () => {
    const headers = [
      'CODIGO',
      'EMPRESA',
      'RED',
      'FECHA',
      'ESTADO_REGISTRO',
      'VENTA_POS_BS',
      'TOTAL_BS',
      'RECAUDADO_USD',
      'DIFERENCIA_FINAL_USD',
      'ESTADO_CUADRE',
    ];
    const rows = filteredClosures.map((c) => [
      c.receiptCode,
      c.storeName,
      c.networkName,
      c.date,
      c.status,
      c.breakdown.ventaPosBs.toFixed(2),
      c.matrix.totalBs.toFixed(2),
      c.matrix.totalUSD.toFixed(2),
      c.matrix.diferenciaTotalFinalUSD.toFixed(2),
      c.matrix.cuadreEstado,
    ]);
    downloadSafeCSV(headers, rows, `Reporte_FV_GRUPO_${startDate}_a_${endDate}.csv`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Header & Date Range Filter Bento Tile */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-purple-900/40 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 shadow-lg">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tight font-sans">
                Módulo de Analítica y Reportes Financieros
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                Consolidación matemática de recaudaciones, divisas y auditoría de diferencias para FV GRUPO.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all shadow-sm"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Exportar Excel/CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir Balance</span>
            </button>
          </div>
        </div>

        {/* Date Filter Toolbar */}
        <div className="pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          
          {/* Quick Preset Segmented Buttons */}
          <div className="flex items-center bg-slate-950/90 p-1 rounded-2xl border border-slate-800">
            <button
              onClick={() => handlePresetChange('hoy')}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                rangeType === 'hoy' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Hoy
            </button>
            <button
              onClick={() => handlePresetChange('semana')}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                rangeType === 'semana' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Últimos 7 Días
            </button>
            <button
              onClick={() => handlePresetChange('mes')}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                rangeType === 'mes' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Este Mes
            </button>
            <button
              onClick={() => setRangeType('custom')}
              className={`px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                rangeType === 'custom' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rango Personalizado
            </button>
          </div>

          {/* Custom Date Pickers & Status Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'confirmado' | 'pendiente')}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            >
              <option value="all">Confirmados y Pendientes</option>
              <option value="confirmado">Solo Confirmados</option>
              <option value="pendiente">Solo Pendientes</option>
            </select>
            <Calendar className="w-4 h-4 text-slate-500" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setRangeType('custom');
              }}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            />
            <span className="text-slate-500 font-bold">hasta</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setRangeType('custom');
              }}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-1.5 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            />
          </div>

        </div>
      </div>

      {/* Main Report View Bento Segmented Navigation */}
      <div className="flex items-center justify-center sm:justify-start gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-3xl text-xs font-black shadow-lg">
        <button
          onClick={() => setActiveReportTab('consolidado')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl transition-all ${
            activeReportTab === 'consolidado'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>1. Balance General Consolidado</span>
        </button>

        <button
          onClick={() => setActiveReportTab('redes')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl transition-all ${
            activeReportTab === 'redes'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>2. Balance por Redes</span>
        </button>

        <button
          onClick={() => setActiveReportTab('tiendas')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl transition-all ${
            activeReportTab === 'tiendas'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <StoreIcon className="w-4 h-4" />
          <span>3. Balance por Tienda / Empresa</span>
        </button>

        <button
          onClick={() => setActiveReportTab('mini-cajas')}
          className={`flex items-center gap-2 px-5 py-3 rounded-2xl transition-all ${
            activeReportTab === 'mini-cajas'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Scale className="w-4 h-4 text-emerald-400" />
          <span>4. Mini Reporte Resultado Cajas</span>
        </button>
      </div>

      {/* --- VISTA 4: MINI REPORTE RESULTADO DE CAJAS --- */}
      {activeReportTab === 'mini-cajas' && (
        <CashResultMiniReport
          closures={closures}
          stores={stores}
          networks={networks}
        />
      )}

      {/* --- VISTA 1: BALANCE GENERAL CONSOLIDADO --- */}
      {activeReportTab === 'consolidado' && (
        <div className="space-y-6">
          
          {/* Consolidated Global Totals Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            
            {/* Total Sales POS Tile */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl hover:border-slate-700 transition-all duration-300">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Venta POS Esperada Acumulada
              </span>
              <div className="text-2xl font-black text-amber-300 tracking-tight">
                {formatBs(totalVentaPosBs)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Suma total reportada del sistema POS
              </p>
            </div>

            {/* Recaudado Bs Tile */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl hover:border-slate-700 transition-all duration-300">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Ingresos en Bolívares (Bs)
              </span>
              <div className="text-2xl font-black text-emerald-400 tracking-tight">
                {formatBs(totalRecaudadoBs)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Efectivo, Punto de Venta y Pago Móvil
              </p>
            </div>

            {/* Recaudado $ Tile */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl hover:border-slate-700 transition-all duration-300">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                Ingresos en Divisas ($)
              </span>
              <div className="text-2xl font-black text-indigo-300 tracking-tight">
                {formatUSD(totalRecaudadoUSD)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Cashea, Zelle, $ Efectivo, Binance, PayPal
              </p>
            </div>

          </div>

          {/* Detailed Payment Method Breakdown Bento Card */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <h3 className="text-xs font-black text-white uppercase tracking-wider border-b border-slate-800 pb-3.5 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <DollarSign className="w-4 h-4" />
              </div>
              <span>Desglose Consolidado por Método de Pago y Renglones</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-slate-500 block font-semibold text-[10px]">EFECTIVO BS:</span>
                <span className="font-bold text-slate-200">{formatBs(totalEfectivoBs)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-slate-500 block font-semibold text-[10px]">PUNTO BS:</span>
                <span className="font-bold text-slate-200">{formatBs(totalPuntoBs)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-slate-500 block font-semibold text-[10px]">PAGO MÓVIL BS:</span>
                <span className="font-bold text-slate-200">{formatBs(totalPagoMovilBs)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-purple-900/50">
                <span className="text-purple-400 block font-bold text-[10px]">$ EFECTIVO:</span>
                <span className="font-extrabold text-purple-200">{formatUSD(totalEfectivoUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-indigo-900/50">
                <span className="text-indigo-400 block font-bold text-[10px]">ZELLE $:</span>
                <span className="font-extrabold text-indigo-200">{formatUSD(totalZelleUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-pink-900/50">
                <span className="text-pink-400 block font-bold text-[10px]">CASHEA $:</span>
                <span className="font-extrabold text-pink-200">{formatUSD(totalCasheaUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-amber-900/50">
                <span className="text-amber-400 block font-bold text-[10px]">BINANCE USDT:</span>
                <span className="font-extrabold text-amber-200">{formatUSD(totalBinanceUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-cyan-900/50">
                <span className="text-cyan-400 block font-bold text-[10px]">PAYPAL $:</span>
                <span className="font-extrabold text-cyan-200">{formatUSD(totalPaypalUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-slate-500 block font-semibold text-[10px]">VUELTOS/EGRESOS $:</span>
                <span className="font-bold text-slate-200">{formatUSD(totalDolaresPagadosUSD)}</span>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="text-slate-500 block font-semibold text-[10px]">DEUDAS / FIADOS $:</span>
                <span className="font-bold text-slate-200">{formatUSD(totalDeudaUSD)}</span>
              </div>
            </div>

            {/* Net Difference Highlight Row */}
            <div className={`p-4 rounded-xl border flex items-center justify-between text-sm ${
              Math.abs(netDifferenceUSD) < 0.01
                ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                : netDifferenceUSD > 0
                ? 'bg-amber-950/60 border-amber-800 text-amber-200'
                : 'bg-rose-950/60 border-rose-800 text-rose-200'
            }`}>
              <div className="flex items-center gap-2 font-extrabold">
                <TrendingUp className="w-5 h-5" />
                <span>DIFERENCIA CONSOLIDADA NETO GRUPO ($):</span>
              </div>
              <div className="text-lg font-black font-mono">
                {formatUSD(netDifferenceUSD)}
              </div>
            </div>
          </div>

          {/* Visual Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Pie Chart */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-purple-400" />
                <span>Distribución por Método de Pago ($)</span>
              </h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentMethodPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {paymentMethodPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatUSD(Number(val) || 0)}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Bar Chart by Network */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <span>Comparativo de Recaudación ($) por Red</span>
              </h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={networkBarData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      formatter={(val) => formatUSD(Number(val) || 0)}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }}
                    />
                    <Bar dataKey="Recaudación USD ($)" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* --- VISTA 2: BALANCE POR REDES --- */}
      {activeReportTab === 'redes' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Cuadro Comparativo Agregado por Redes Organizacionales
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800">
                  <th className="py-3 px-4">Red Empresarial</th>
                  <th className="py-3 px-4 text-center">Cierres Procesados</th>
                  <th className="py-3 px-4 text-right">Venta POS Esperada (Bs)</th>
                  <th className="py-3 px-4 text-right">Total Bs Ingresados</th>
                  <th className="py-3 px-4 text-right">Total $ Recaudados</th>
                  <th className="py-3 px-4 text-right">Diferencia Final ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {networkDataMap.map((net) => (
                  <tr key={net.id} className="hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-bold text-purple-300">
                      {net.name}
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-300">
                      {net.closuresCount}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-amber-200">
                      {formatBs(net.ventaPos)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-emerald-400">
                      {formatBs(net.totalBs)}
                    </td>
                    <td className="py-3 px-4 text-right font-black text-indigo-300">
                      {formatUSD(net.totalUSD)}
                    </td>
                    <td className={`py-3 px-4 text-right font-black ${
                      Math.abs(net.diffUSD) < 0.01
                        ? 'text-emerald-400'
                        : net.diffUSD > 0
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}>
                      {formatUSD(net.diffUSD)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- VISTA 3: BALANCE POR TIENDA / EMPRESA --- */}
      {activeReportTab === 'tiendas' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Desglose Individualizado por Punto de Venta / Empresa
            </h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800">
                  <th className="py-3 px-4">Empresa / Sucursal</th>
                  <th className="py-3 px-4">Red Perteneciente</th>
                  <th className="py-3 px-4 text-center">Declaraciones</th>
                  <th className="py-3 px-4 text-right">Venta POS (Bs)</th>
                  <th className="py-3 px-4 text-right">Recaudación Divisas ($)</th>
                  <th className="py-3 px-4 text-right">Diferencia Neta ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-200">
                {storeDataMap.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-bold text-white">
                      {st.name}
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {st.networkName}
                    </td>
                    <td className="py-3 px-4 text-center font-semibold">
                      {st.closuresCount}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-amber-200">
                      {formatBs(st.ventaPos)}
                    </td>
                    <td className="py-3 px-4 text-right font-black text-indigo-300">
                      {formatUSD(st.totalUSD)}
                    </td>
                    <td className={`py-3 px-4 text-right font-black ${
                      Math.abs(st.diffUSD) < 0.01
                        ? 'text-emerald-400'
                        : st.diffUSD > 0
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}>
                      {formatUSD(st.diffUSD)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
