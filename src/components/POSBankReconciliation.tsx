/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { ClosureRecord, Network, Store, POSBatch } from '../types';
import {
  formatBs,
  formatUSD,
  formatDate,
  getTodayDateString,
} from '../utils/financial';
import {
  CreditCard,
  Building,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  Download,
  Printer,
  Search,
  CheckCircle2,
  Clock,
  ArrowUpDown,
  Building2,
  Layers,
  Sparkles,
  PieChart,
  Table as TableIcon,
  ShieldCheck,
  CheckSquare,
  Square,
  FileSpreadsheet,
  TrendingUp,
  Store as StoreIcon,
} from 'lucide-react';

interface POSBankReconciliationProps {
  closures: ClosureRecord[];
  stores: Store[];
  networks: Network[];
  onOpenClosure?: (closure: ClosureRecord) => void;
  onUpdateClosure?: (updated: ClosureRecord) => Promise<void>;
}

interface EnrichedPOSLot {
  id: string;
  batchId: string;
  bankName: string;
  lotNumber: string;
  debitoBs: number;
  creditoBs: number;
  totalBs: number;
  notes?: string;
  reconciled?: boolean;
  // Parent closure metadata
  closureId: string;
  receiptCode: string;
  date: string;
  timeString: string;
  storeId: string;
  storeName: string;
  networkId: string;
  networkName: string;
  registerNumber: string;
  cashierName: string;
  shift: string;
  exchangeRate: number;
  closureStatus: string;
  parentClosure: ClosureRecord;
}

interface BankSummary {
  bankName: string;
  totalDebitoBs: number;
  totalCreditoBs: number;
  totalGeneralBs: number;
  totalEquivalentUSD: number;
  lotCount: number;
  percentage: number;
  reconciledCount: number;
}

export const POSBankReconciliation: React.FC<POSBankReconciliationProps> = ({
  closures,
  stores,
  networks,
  onOpenClosure,
  onUpdateClosure,
}) => {
  // Navigation & Temporal Mode
  const [temporalMode, setTemporalMode] = useState<'single-day' | 'range'>('single-day');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState<string>(getTodayDateString());

  // Store & Network Filters
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>('all');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('all');
  const [selectedBankFilter, setSelectedBankFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [reconciledFilter, setReconciledFilter] = useState<'all' | 'reconciled' | 'pending'>('all');

  // Sub-view Tab: 'ambas' | 'resumen-bancos' | 'matriz-lotes'
  const [activeSubTab, setActiveSubTab] = useState<'ambas' | 'resumen-bancos' | 'matriz-lotes'>('ambas');

  // Date Shift Helpers for single-day mode
  const handlePrevDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleGoToday = () => {
    setSelectedDate(getTodayDateString());
  };

  // Filter stores according to selected network
  const availableStores = useMemo(() => {
    if (selectedNetworkId === 'all') return stores;
    return stores.filter((s) => s.networkId === selectedNetworkId);
  }, [stores, selectedNetworkId]);

  // Extract all individual POS lots enriched with parent closure metadata
  const allEnrichedLots: EnrichedPOSLot[] = useMemo(() => {
    const lots: EnrichedPOSLot[] = [];

    closures.forEach((c) => {
      // Check if closure matches date criteria
      if (temporalMode === 'single-day') {
        if (c.date !== selectedDate) return;
      } else {
        if (c.date < startDate || c.date > endDate) return;
      }

      // Check network / store filters
      if (selectedNetworkId !== 'all' && c.networkId !== selectedNetworkId) return;
      if (selectedStoreId !== 'all' && c.storeId !== selectedStoreId) return;

      // Extract closure time
      const createdDate = new Date(c.createdAt);
      const timeStr = isNaN(createdDate.getTime())
        ? '—'
        : createdDate.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });

      // Look into c.posBatches or c.breakdown.posBatches
      const batches: POSBatch[] =
        c.posBatches || c.breakdown?.posBatches || [];

      if (batches.length > 0) {
        batches.forEach((b, idx) => {
          const deb = b.debitoBs || 0;
          const cred = b.creditoBs || 0;
          const tot = b.totalBs || deb + cred;

          lots.push({
            id: `${c.id}-${b.id || idx}`,
            batchId: b.id || `batch-${idx}`,
            bankName: b.bankName || 'Otro Banco',
            lotNumber: b.lotNumber || 'S/N',
            debitoBs: deb,
            creditoBs: cred,
            totalBs: tot,
            notes: b.notes,
            reconciled: b.reconciled || false,
            closureId: c.id,
            receiptCode: c.receiptCode,
            date: c.date,
            timeString: timeStr,
            storeId: c.storeId,
            storeName: c.storeName,
            networkId: c.networkId,
            networkName: c.networkName,
            registerNumber: c.registerNumber,
            cashierName: c.cashierName,
            shift: c.shift,
            exchangeRate: c.exchangeRate || 1,
            closureStatus: c.status,
            parentClosure: c,
          });
        });
      } else if (c.breakdown?.puntoBs && c.breakdown.puntoBs > 0) {
        // Fallback for closures that don't have individual batches declared
        lots.push({
          id: `${c.id}-legacy`,
          batchId: `batch-legacy`,
          bankName: 'Punto General (Sin Desglose)',
          lotNumber: 'Cierre Global',
          debitoBs: c.breakdown.puntoBs,
          creditoBs: 0,
          totalBs: c.breakdown.puntoBs,
          notes: 'Lote consolidado de planilla de cierre',
          reconciled: false,
          closureId: c.id,
          receiptCode: c.receiptCode,
          date: c.date,
          timeString: timeStr,
          storeId: c.storeId,
          storeName: c.storeName,
          networkId: c.networkId,
          networkName: c.networkName,
          registerNumber: c.registerNumber,
          cashierName: c.cashierName,
          shift: c.shift,
          exchangeRate: c.exchangeRate || 1,
          closureStatus: c.status,
          parentClosure: c,
        });
      }
    });

    return lots;
  }, [
    closures,
    temporalMode,
    selectedDate,
    startDate,
    endDate,
    selectedNetworkId,
    selectedStoreId,
  ]);

  // Distinct banks present in the dataset
  const distinctBanks = useMemo(() => {
    const set = new Set<string>();
    allEnrichedLots.forEach((l) => set.add(l.bankName));
    return Array.from(set).sort();
  }, [allEnrichedLots]);

  // Apply bank and search filters
  const filteredLots = useMemo(() => {
    return allEnrichedLots.filter((lot) => {
      if (selectedBankFilter !== 'all' && lot.bankName !== selectedBankFilter) {
        return false;
      }
      if (reconciledFilter === 'reconciled' && !lot.reconciled) return false;
      if (reconciledFilter === 'pending' && lot.reconciled) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          lot.bankName.toLowerCase().includes(q) ||
          lot.lotNumber.toLowerCase().includes(q) ||
          lot.cashierName.toLowerCase().includes(q) ||
          lot.storeName.toLowerCase().includes(q) ||
          lot.receiptCode.toLowerCase().includes(q) ||
          lot.registerNumber.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [allEnrichedLots, selectedBankFilter, reconciledFilter, searchQuery]);

  // Calculate Aggregated Bank Summary
  const bankSummaries: BankSummary[] = useMemo(() => {
    const map = new Map<
      string,
      { deb: number; cred: number; tot: number; usd: number; count: number; rec: number }
    >();

    allEnrichedLots.forEach((l) => {
      const prev = map.get(l.bankName) || {
        deb: 0,
        cred: 0,
        tot: 0,
        usd: 0,
        count: 0,
        rec: 0,
      };
      const usdEquiv = l.totalBs / (l.exchangeRate || 1);
      map.set(l.bankName, {
        deb: prev.deb + l.debitoBs,
        cred: prev.cred + l.creditoBs,
        tot: prev.tot + l.totalBs,
        usd: prev.usd + usdEquiv,
        count: prev.count + 1,
        rec: prev.rec + (l.reconciled ? 1 : 0),
      });
    });

    const grandTotalBs = Array.from(map.values()).reduce((a, b) => a + b.tot, 0);

    const summaries: BankSummary[] = Array.from(map.entries()).map(([bank, data]) => ({
      bankName: bank,
      totalDebitoBs: data.deb,
      totalCreditoBs: data.cred,
      totalGeneralBs: data.tot,
      totalEquivalentUSD: data.usd,
      lotCount: data.count,
      reconciledCount: data.rec,
      percentage: grandTotalBs > 0 ? (data.tot / grandTotalBs) * 100 : 0,
    }));

    // Sort descending by total volume
    return summaries.sort((a, b) => b.totalGeneralBs - a.totalGeneralBs);
  }, [allEnrichedLots]);

  // Overall Totals
  const totalVolumeBs = useMemo(
    () => filteredLots.reduce((acc, l) => acc + l.totalBs, 0),
    [filteredLots]
  );
  const totalDebitoBs = useMemo(
    () => filteredLots.reduce((acc, l) => acc + l.debitoBs, 0),
    [filteredLots]
  );
  const totalCreditoBs = useMemo(
    () => filteredLots.reduce((acc, l) => acc + l.creditoBs, 0),
    [filteredLots]
  );
  const totalLotsCount = filteredLots.length;
  const topBank = bankSummaries[0]?.bankName || 'Ninguno';

  // Toggle reconciled state for a specific lot
  const handleToggleReconciled = async (lot: EnrichedPOSLot) => {
    if (!onUpdateClosure) return;

    const parent = lot.parentClosure;
    const currentBatches = parent.posBatches || parent.breakdown?.posBatches || [];

    const updatedBatches = currentBatches.map((b) => {
      if (b.id === lot.batchId || b.lotNumber === lot.lotNumber) {
        return { ...b, reconciled: !b.reconciled };
      }
      return b;
    });

    const updatedClosure: ClosureRecord = {
      ...parent,
      posBatches: updatedBatches,
      breakdown: {
        ...parent.breakdown,
        posBatches: updatedBatches,
      },
    };

    await onUpdateClosure(updatedClosure);
  };

  // CSV Export Handler
  const handleExportCSV = () => {
    if (filteredLots.length === 0) return;

    const headers = [
      'Fecha',
      'Hora Cierre',
      'Empresa / Tienda',
      'Caja',
      'Cajero Responsable',
      'Banco Emisor',
      'N° de Lote',
      'Débito (Bs.)',
      'Crédito (Bs.)',
      'Total Lote (Bs.)',
      'Tasa Bs/$',
      'Equiv USD ($)',
      'Estado Conciliado',
      'Código Recibo',
    ];

    const rows = filteredLots.map((l) => [
      l.date,
      l.timeString,
      `"${l.storeName.replace(/"/g, '""')}"`,
      `"${l.registerNumber.replace(/"/g, '""')}"`,
      `"${l.cashierName.replace(/"/g, '""')}"`,
      `"${l.bankName.replace(/"/g, '""')}"`,
      `"${l.lotNumber.replace(/"/g, '""')}"`,
      l.debitoBs.toFixed(2),
      l.creditoBs.toFixed(2),
      l.totalBs.toFixed(2),
      l.exchangeRate.toFixed(2),
      (l.totalBs / l.exchangeRate).toFixed(2),
      l.reconciled ? 'CONCILIADO' : 'PENDIENTE',
      `"${l.receiptCode}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const dateLabel =
      temporalMode === 'single-day' ? selectedDate : `${startDate}_a_${endDate}`;
    link.setAttribute('download', `conciliacion_bancaria_puntos_${dateLabel}.csv`);
    document.body.appendChild(link);
    link.click();
    URL.revokeObjectURL(url);
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Top Banner & Control Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
        
        {/* Title and Top Actions */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-emerald-500 flex items-center justify-center text-white shadow-xl shadow-purple-600/25">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-white font-sans tracking-tight">
                  Conciliación Diaria de Puntos por Banco
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-950 text-purple-300 border border-purple-800">
                  Auditoría Bancaria
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Relación consolidada de lotes procesados en puntos de venta, agrupados por entidad bancaria.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* Export CSV */}
            <button
              id="btn-export-pos-csv"
              onClick={handleExportCSV}
              disabled={filteredLots.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Exportar CSV</span>
            </button>

            {/* Print Report */}
            <button
              id="btn-print-pos-report"
              onClick={handlePrint}
              disabled={filteredLots.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-600/30 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir Relación</span>
            </button>
          </div>
        </div>

        {/* Temporal Filters Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          
          {/* Mode Selector (Single Day vs Range) */}
          <div className="md:col-span-4 flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 shadow-inner">
            <button
              onClick={() => setTemporalMode('single-day')}
              className={`flex-1 py-1.5 px-3 rounded-xl font-bold transition-all text-center ${
                temporalMode === 'single-day'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Día a Día (Navegador)
            </button>
            <button
              onClick={() => setTemporalMode('range')}
              className={`flex-1 py-1.5 px-3 rounded-xl font-bold transition-all text-center ${
                temporalMode === 'range'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Rango de Fechas
            </button>
          </div>

          {/* Temporal Navigator Controls */}
          <div className="md:col-span-8 flex flex-wrap items-center gap-2">
            {temporalMode === 'single-day' ? (
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <button
                  id="btn-prev-day"
                  onClick={handlePrevDay}
                  title="Día Anterior"
                  className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-400" />
                  <input
                    id="date-picker-single-day"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-slate-100 font-bold text-xs focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400 pl-1 border-l border-slate-800">
                    {formatDate(selectedDate)}
                  </span>
                </div>

                <button
                  id="btn-next-day"
                  onClick={handleNextDay}
                  title="Día Siguiente"
                  className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  onClick={handleGoToday}
                  className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-purple-500/40 text-purple-300 font-bold text-xs transition-all"
                >
                  Hoy
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5">
                  <span className="text-slate-400 font-bold text-[10px]">DESDE:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent text-slate-100 font-bold text-xs focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5">
                  <span className="text-slate-400 font-bold text-[10px]">HASTA:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent text-slate-100 font-bold text-xs focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Secondary Filter Bar (Red, Tienda, Banco, Búsqueda) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
          
          {/* Red Selector */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Red Empresarial:
            </label>
            <select
              value={selectedNetworkId}
              onChange={(e) => {
                setSelectedNetworkId(e.target.value);
                setSelectedStoreId('all');
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
            >
              <option value="all">Todas las Redes (Consolidado)</option>
              {networks.map((net) => (
                <option key={net.id} value={net.id}>
                  {net.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tienda / Sucursal */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Empresa / Tienda:
            </label>
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
            >
              <option value="all">Todas las Tiendas</option>
              {availableStores.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          {/* Banco Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Filtrar por Banco:
            </label>
            <select
              value={selectedBankFilter}
              onChange={(e) => setSelectedBankFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
            >
              <option value="all">Todos los Bancos ({distinctBanks.length})</option>
              {distinctBanks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Búsqueda por Lote o Cajero */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
              Buscar (Lote / Cajero / Caja):
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ej. 0045, María..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-slate-100 font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>
          </div>

        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
        
        {/* Total General Puntos */}
        <div className="bg-gradient-to-br from-purple-950/40 via-slate-900 to-slate-900 border border-purple-500/30 rounded-2xl p-4 shadow-lg space-y-1">
          <div className="flex items-center justify-between text-purple-400">
            <span className="font-extrabold uppercase text-[10px] tracking-wider">
              Total Puntos de Venta
            </span>
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="font-mono font-black text-xl text-purple-200">
            {formatBs(totalVolumeBs)}
          </div>
          <p className="text-[10px] text-slate-400">
            {totalLotsCount} lotes procesados
          </p>
        </div>

        {/* Total Débito */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-1">
          <div className="flex items-center justify-between text-blue-400">
            <span className="font-extrabold uppercase text-[10px] tracking-wider">
              Total Débito (Bs.)
            </span>
            <ArrowUpDown className="w-4 h-4" />
          </div>
          <div className="font-mono font-black text-lg text-blue-200">
            {formatBs(totalDebitoBs)}
          </div>
          <p className="text-[10px] text-slate-400">
            {totalVolumeBs > 0 ? ((totalDebitoBs / totalVolumeBs) * 100).toFixed(1) : 0}% del volumen
          </p>
        </div>

        {/* Total Crédito */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-1">
          <div className="flex items-center justify-between text-indigo-400">
            <span className="font-extrabold uppercase text-[10px] tracking-wider">
              Total Crédito (Bs.)
            </span>
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="font-mono font-black text-lg text-indigo-200">
            {formatBs(totalCreditoBs)}
          </div>
          <p className="text-[10px] text-slate-400">
            {totalVolumeBs > 0 ? ((totalCreditoBs / totalVolumeBs) * 100).toFixed(1) : 0}% del volumen
          </p>
        </div>

        {/* Banco Líder */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-1">
          <div className="flex items-center justify-between text-emerald-400">
            <span className="font-extrabold uppercase text-[10px] tracking-wider">
              Banco Líder del Día
            </span>
            <Building className="w-4 h-4" />
          </div>
          <div className="font-bold text-sm text-emerald-200 truncate">
            {topBank}
          </div>
          <p className="text-[10px] text-slate-400">
            Mayor concentración de cobros
          </p>
        </div>

        {/* Estado Conciliación */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-lg space-y-1">
          <div className="flex items-center justify-between text-amber-400">
            <span className="font-extrabold uppercase text-[10px] tracking-wider">
              Conciliación Bancaria
            </span>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="font-mono font-bold text-sm text-amber-200">
            {filteredLots.filter((l) => l.reconciled).length} / {totalLotsCount} Lotes
          </div>
          <p className="text-[10px] text-slate-400">
            Marcados con extracto bancario
          </p>
        </div>

      </div>

      {/* Sub-view Switcher Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800">
          <button
            onClick={() => setActiveSubTab('ambas')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'ambas'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Vista Completa (Resumen + Matriz)
          </button>
          <button
            onClick={() => setActiveSubTab('resumen-bancos')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'resumen-bancos'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            A) Resumen por Banco
          </button>
          <button
            onClick={() => setActiveSubTab('matriz-lotes')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === 'matriz-lotes'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            B) Matriz Detallada de Lotes
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={reconciledFilter}
            onChange={(e) =>
              setReconciledFilter(e.target.value as 'all' | 'reconciled' | 'pending')
            }
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-xs text-slate-300 font-semibold focus:outline-none"
          >
            <option value="all">Ver Todos los Lotes</option>
            <option value="reconciled">Solo Conciliados (✓)</option>
            <option value="pending">Solo Pendientes de Conciliar</option>
          </select>
        </div>
      </div>

      {/* --- SECCIÓN A: RESUMEN DIARIO AGRUPADO POR BANCO --- */}
      {(activeSubTab === 'ambas' || activeSubTab === 'resumen-bancos') && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                <PieChart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  A) Resumen Consolidado Agrupado por Entidad Bancaria
                </h3>
                <p className="text-[11px] text-slate-400">
                  Total acumulado en Bolívares y porcentaje de participación por cada banco emisor.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-950 text-purple-300 border border-purple-900">
              {bankSummaries.length} Bancos con Operaciones
            </span>
          </div>

          {bankSummaries.length === 0 ? (
            <div className="py-8 text-center text-slate-400 space-y-2">
              <CreditCard className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-xs">
                No se registraron lotes de puntos de venta para el período o filtros seleccionados.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Bank Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {bankSummaries.map((bs, i) => (
                  <div
                    key={bs.bankName}
                    className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-4 space-y-3 hover:border-purple-500/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-sm shadow-purple-400/50"></span>
                        <h4 className="font-bold text-slate-100 text-xs truncate max-w-[150px]">
                          {bs.bankName}
                        </h4>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-purple-950/80 text-purple-300 border border-purple-800 font-mono font-bold text-[10px]">
                        {bs.percentage.toFixed(1)}%
                      </span>
                    </div>

                    {/* Progress visual bar */}
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-purple-500 to-emerald-400 h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, Math.max(5, bs.percentage))}%` }}
                      ></div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono pt-1">
                      <div>
                        <span className="text-slate-500 block text-[10px]">DÉBITO (Bs.):</span>
                        <span className="text-slate-300 font-semibold">{formatBs(bs.totalDebitoBs)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px]">CRÉDITO (Bs.):</span>
                        <span className="text-slate-300 font-semibold">{formatBs(bs.totalCreditoBs)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 font-mono">
                      <div>
                        <span className="text-[10px] text-slate-500 block">TOTAL BANCO:</span>
                        <span className="font-bold text-emerald-400 text-sm">
                          {formatBs(bs.totalGeneralBs)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 block">LOTES:</span>
                        <span className="font-bold text-purple-300 text-xs">
                          {bs.lotCount} {bs.lotCount === 1 ? 'lote' : 'lotes'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bank Summary Table */}
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider bg-slate-950/60">
                      <th className="py-2.5 px-3 font-bold">#</th>
                      <th className="py-2.5 px-3 font-bold">Entidad Bancaria</th>
                      <th className="py-2.5 px-3 font-bold text-center">Cant. Lotes</th>
                      <th className="py-2.5 px-3 font-bold text-right">Total Débito (Bs.)</th>
                      <th className="py-2.5 px-3 font-bold text-right">Total Crédito (Bs.)</th>
                      <th className="py-2.5 px-3 font-bold text-right">Total Acumulado (Bs.)</th>
                      <th className="py-2.5 px-3 font-bold text-right">Equiv. USD ($)</th>
                      <th className="py-2.5 px-3 font-bold text-center">% Part.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {bankSummaries.map((b, idx) => (
                      <tr key={b.bankName} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 px-3 text-slate-500 font-bold">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-sans font-bold text-slate-200">
                          {b.bankName}
                        </td>
                        <td className="py-2.5 px-3 text-center text-purple-300 font-bold">
                          {b.lotCount}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300">
                          {formatBs(b.totalDebitoBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300">
                          {formatBs(b.totalCreditoBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-400 text-xs">
                          {formatBs(b.totalGeneralBs)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-400 text-xs">
                          {formatUSD(b.totalEquivalentUSD)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-purple-400">
                          {b.percentage.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-700 bg-slate-950 font-mono font-bold text-xs">
                      <td colSpan={2} className="py-3 px-3 text-slate-200 uppercase font-sans">
                        Totales Generales:
                      </td>
                      <td className="py-3 px-3 text-center text-purple-300">{totalLotsCount}</td>
                      <td className="py-3 px-3 text-right text-slate-200">{formatBs(totalDebitoBs)}</td>
                      <td className="py-3 px-3 text-right text-slate-200">{formatBs(totalCreditoBs)}</td>
                      <td className="py-3 px-3 text-right text-emerald-400 text-sm">
                        {formatBs(totalVolumeBs)}
                      </td>
                      <td className="py-3 px-3 text-right text-slate-300">
                        {formatUSD(
                          bankSummaries.reduce((a, b) => a + b.totalEquivalentUSD, 0)
                        )}
                      </td>
                      <td className="py-3 px-3 text-center text-purple-400">100%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- SECCIÓN B: MATRIZ DETALLADA DE LOTES DEL DÍA --- */}
      {(activeSubTab === 'ambas' || activeSubTab === 'matriz-lotes') && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <TableIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  B) Matriz Detallada de Lotes Individuales
                </h3>
                <p className="text-[11px] text-slate-400">
                  Auditoría punto a punto: Fecha, Tienda, Caja, Banco, N° de Lote, Débito, Crédito y Cajero.
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-400">
              Mostrando <strong className="text-slate-200 font-mono">{filteredLots.length}</strong> lotes
            </div>
          </div>

          {filteredLots.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <FileSpreadsheet className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-xs font-semibold">
                No se encontraron lotes que coincidan con los criterios de búsqueda.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] text-slate-400 uppercase tracking-wider bg-slate-950/80">
                    <th className="py-3 px-3 font-bold text-center w-12">Conc.</th>
                    <th className="py-3 px-3 font-bold">Fecha / Hora</th>
                    <th className="py-3 px-3 font-bold">Empresa / Sucursal</th>
                    <th className="py-3 px-3 font-bold">Caja & Turno</th>
                    <th className="py-3 px-3 font-bold">Banco Emisor</th>
                    <th className="py-3 px-3 font-bold text-center">N° de Lote</th>
                    <th className="py-3 px-3 font-bold text-right">Débito (Bs.)</th>
                    <th className="py-3 px-3 font-bold text-right">Crédito (Bs.)</th>
                    <th className="py-3 px-3 font-bold text-right">Total Lote (Bs.)</th>
                    <th className="py-3 px-3 font-bold">Cajero Responsable</th>
                    <th className="py-3 px-3 font-bold text-center">Recibo Cierre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {filteredLots.map((lot) => (
                    <tr
                      key={lot.id}
                      className={`hover:bg-slate-800/40 transition-colors ${
                        lot.reconciled ? 'bg-emerald-950/15' : ''
                      }`}
                    >
                      {/* Conciliado Checkbox */}
                      <td className="py-3 px-3 text-center align-middle">
                        <button
                          type="button"
                          onClick={() => handleToggleReconciled(lot)}
                          title={
                            lot.reconciled
                              ? 'Lote Conciliado con Estado de Cuenta (Click para desmarcar)'
                              : 'Marcar como Conciliado con Estado de Cuenta'
                          }
                          className="text-slate-400 hover:text-emerald-400 transition-colors"
                        >
                          {lot.reconciled ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 inline" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-600 inline" />
                          )}
                        </button>
                      </td>

                      {/* Fecha y Hora */}
                      <td className="py-3 px-3 whitespace-nowrap align-middle">
                        <span className="text-slate-200 font-bold block text-[11px]">
                          {lot.date}
                        </span>
                        <span className="text-slate-500 text-[10px] block">
                          {lot.timeString}
                        </span>
                      </td>

                      {/* Empresa / Tienda */}
                      <td className="py-3 px-3 font-sans align-middle whitespace-nowrap">
                        <span className="font-bold text-slate-100 block">
                          {lot.storeName}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          {lot.networkName}
                        </span>
                      </td>

                      {/* Caja y Turno */}
                      <td className="py-3 px-3 align-middle whitespace-nowrap">
                        <span className="text-purple-300 font-bold block text-[11px]">
                          {lot.registerNumber}
                        </span>
                        <span className="text-[10px] text-slate-400 uppercase">
                          Turno {lot.shift}
                        </span>
                      </td>

                      {/* Banco Emisor */}
                      <td className="py-3 px-3 font-sans align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-purple-400 shrink-0"></span>
                          <span className="font-bold text-slate-200 text-xs">
                            {lot.bankName}
                          </span>
                        </div>
                        {lot.notes && (
                          <span className="text-[10px] text-slate-500 block pl-3.5 truncate max-w-[140px]">
                            {lot.notes}
                          </span>
                        )}
                      </td>

                      {/* Número de Lote */}
                      <td className="py-3 px-3 text-center align-middle whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-purple-300 font-mono font-bold text-xs shadow-inner">
                          #{lot.lotNumber}
                        </span>
                      </td>

                      {/* Débito (Bs.) */}
                      <td className="py-3 px-3 text-right align-middle text-slate-300 whitespace-nowrap">
                        {formatBs(lot.debitoBs)}
                      </td>

                      {/* Crédito (Bs.) */}
                      <td className="py-3 px-3 text-right align-middle text-slate-300 whitespace-nowrap">
                        {formatBs(lot.creditoBs)}
                      </td>

                      {/* Total Lote (Bs.) */}
                      <td className="py-3 px-3 text-right align-middle font-bold text-emerald-400 text-xs whitespace-nowrap">
                        {formatBs(lot.totalBs)}
                      </td>

                      {/* Cajero Responsable */}
                      <td className="py-3 px-3 font-sans align-middle text-slate-300 whitespace-nowrap">
                        <span className="font-medium text-xs">{lot.cashierName}</span>
                      </td>

                      {/* Código Recibo / Botón para abrir cierre */}
                      <td className="py-3 px-3 text-center align-middle whitespace-nowrap font-mono">
                        {onOpenClosure ? (
                          <button
                            type="button"
                            onClick={() => onOpenClosure(lot.parentClosure)}
                            title="Ver Matriz de Cierre Completa"
                            className="px-2.5 py-1 rounded-lg bg-purple-950/60 hover:bg-purple-900/80 border border-purple-800 text-purple-300 text-[11px] font-bold transition-all"
                          >
                            {lot.receiptCode}
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">
                            {lot.receiptCode}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
