/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UserRole, Network, Store, ClosureRecord, AdminUser } from '../types';
import { formatBs, formatUSD, formatDate, getTodayDateString } from '../utils/financial';
import { ClosureMatrixView } from './ClosureMatrixView';
import { ClosureCompactCard } from './ClosureCompactCard';
import { ClosureArchiveNavigator } from './ClosureArchiveNavigator';
import { CashResultMiniReport } from './CashResultMiniReport';
import { AdminManagerModal } from './AdminManagerModal';
import {
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Store as StoreIcon,
  Calendar,
  Eye,
  FileSpreadsheet,
  Printer,
  Trash2,
  TrendingUp,
  X,
  Layers,
  LayoutGrid,
  Table,
  ShieldCheck,
  UserCheck,
  Crown,
  FileText,
  Scale,
} from 'lucide-react';

interface AdminDashboardProps {
  userRole?: UserRole;
  networks: Network[];
  stores: Store[];
  closures: ClosureRecord[];
  todayRate: number;
  adminPin?: string;
  administrators?: AdminUser[];
  onUpdateClosure: (updated: ClosureRecord) => Promise<void>;
  onConfirmClosure: (id: string, adminNotes?: string, confirmedBy?: string) => Promise<void>;
  onDeleteClosure: (id: string) => Promise<void>;
  onPrintClosure: (closure: ClosureRecord) => void;
  onAddAdmin?: (newAdmin: Omit<AdminUser, 'id' | 'createdAt'>) => void;
  onUpdateAdmin?: (updatedAdmin: AdminUser) => void;
  onDeleteAdmin?: (id: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  userRole = 'admin',
  networks,
  stores,
  closures,
  todayRate,
  adminPin = 'admin123',
  administrators = [],
  onUpdateClosure,
  onConfirmClosure,
  onDeleteClosure,
  onPrintClosure,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
}) => {
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pendiente' | 'confirmado'>('all');
  const [networkFilter, setNetworkFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Admin Manager Modal State
  const [showAdminManagerModal, setShowAdminManagerModal] = useState<boolean>(false);

  // Section 7 Month / Day / Store Archive Navigator States
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  // View mode: compact cards vs full table vs mini report
  const [displayView, setDisplayView] = useState<'cards' | 'table' | 'mini-report'>('cards');

  // Currently opened closure for detailed matrix view
  const [activeClosure, setActiveClosure] = useState<ClosureRecord | null>(null);

  // Filtered stores based on selected network
  const availableStores = networkFilter === 'all'
    ? stores
    : stores.filter((s) => s.networkId === networkFilter);

  // Filter closures logic
  const filteredClosures = closures.filter((c) => {
    // Status filter
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    // Network filter
    if (networkFilter !== 'all' && c.networkId !== networkFilter) return false;
    // Store filter
    if (storeFilter !== 'all' && c.storeId !== storeFilter) return false;

    // Date filter override (specific date picker) vs Month/Day Archive Navigator
    if (dateFilter) {
      if (c.date !== dateFilter) return false;
    } else {
      if (c.date) {
        const parts = c.date.split('-');
        if (parts.length === 3) {
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1; // 0-based month
          const d = parseInt(parts[2], 10);

          if (y !== selectedYear) return false;
          if (m !== selectedMonth) return false;
          if (selectedDay !== null && d !== selectedDay) return false;
        }
      }
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCode = (c.receiptCode || '').toLowerCase().includes(q);
      const matchCashier = (c.cashierName || '').toLowerCase().includes(q);
      const matchStore = (c.storeName || '').toLowerCase().includes(q);
      if (!matchCode && !matchCashier && !matchStore) return false;
    }
    return true;
  });

  // Calculate quick summary metrics
  const pendingClosures = closures.filter((c) => c.status === 'pendiente');
  const todayClosures = closures.filter((c) => c.date === getTodayDateString());
  const todayConfirmed = todayClosures.filter((c) => c.status === 'confirmado');

  const todayTotalVentaBs = todayClosures.reduce((acc, c) => acc + (c.breakdown.ventaPosBs || 0), 0);
  const todayTotalUSD = todayClosures.reduce((acc, c) => acc + (c.matrix.totalUSD || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* KPI Metric Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        
        {/* Pending Card Tile */}
        <div className="bg-slate-900/90 border border-amber-500/30 rounded-3xl p-5 shadow-xl hover:border-amber-500/50 hover:shadow-amber-500/10 transition-all duration-300 relative overflow-hidden flex items-center justify-between group">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
              Pendientes de Confirmación
            </span>
            <div className="text-3xl font-black text-white tracking-tight">
              {pendingClosures.length}
            </div>
            <p className="text-[11px] text-slate-400">
              Cierres ciegos cargados por cajeros
            </p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Confirmed Today Tile */}
        <div className="bg-slate-900/90 border border-emerald-500/30 rounded-3xl p-5 shadow-xl hover:border-emerald-500/50 hover:shadow-emerald-500/10 transition-all duration-300 relative overflow-hidden flex items-center justify-between group">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block">
              Confirmados Hoy
            </span>
            <div className="text-3xl font-black text-white tracking-tight">
              {todayConfirmed.length} <span className="text-sm font-semibold text-slate-400">/ {todayClosures.length}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Cuadres auditados formalmente
            </p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Venta del Día Bs Tile */}
        <div className="bg-slate-900/90 border border-purple-500/30 rounded-3xl p-5 shadow-xl hover:border-purple-500/50 hover:shadow-purple-500/10 transition-all duration-300 relative overflow-hidden flex items-center justify-between group">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400 block">
              Venta POS Declarada Hoy
            </span>
            <div className="text-xl font-black text-purple-200 tracking-tight">
              {formatBs(todayTotalVentaBs)}
            </div>
            <p className="text-[11px] text-slate-400">
              Monto global POS reportado
            </p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
        </div>

        {/* Recaudado $ Hoy Tile */}
        <div className="bg-slate-900/90 border border-indigo-500/30 rounded-3xl p-5 shadow-xl hover:border-indigo-500/50 hover:shadow-indigo-500/10 transition-all duration-300 relative overflow-hidden flex items-center justify-between group">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 block">
              Recaudación Divisas ($)
            </span>
            <div className="text-2xl font-black text-indigo-200 tracking-tight">
              {formatUSD(todayTotalUSD)}
            </div>
            <p className="text-[11px] text-slate-400">
              Cashea, Zelle, Binance, Efectivo
            </p>
          </div>
          <div className="w-13 h-13 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

      </div>

      {/* Section 7: Month, Day & Store Button Archive Navigator */}
      <ClosureArchiveNavigator
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        selectedDay={selectedDay}
        selectedStoreId={storeFilter}
        networks={networks}
        stores={stores}
        onYearChange={(y) => setSelectedYear(y)}
        onMonthChange={(m) => setSelectedMonth(m)}
        onDayChange={(d) => setSelectedDay(d)}
        onStoreChange={(s) => setStoreFilter(s)}
        onResetFilters={() => {
          setStoreFilter('all');
          setSelectedDay(null);
          setDateFilter('');
        }}
      />

      {/* Filter Bento Panel */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
          
          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por código, cajero o tienda..."
              className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl pl-10 pr-3.5 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/80 transition-all"
            />
          </div>

          {/* Filters Row */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            >
              <option value="all">Todos los Estados</option>
              <option value="pendiente">Pendientes de Revisión</option>
              <option value="confirmado">Confirmados / Cerrados</option>
            </select>

            {/* Network Filter */}
            <select
              value={networkFilter}
              onChange={(e) => {
                setNetworkFilter(e.target.value);
                setStoreFilter('all');
              }}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            >
              <option value="all">Todas las Redes</option>
              {networks.map((net) => (
                <option key={net.id} value={net.id}>
                  {net.name}
                </option>
              ))}
            </select>

            {/* Store Filter */}
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            >
              <option value="all">Todas las Empresas/Tiendas</option>
              {availableStores.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>

            {/* Date Filter */}
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="bg-slate-950/90 border border-slate-800 rounded-2xl px-3.5 py-2 text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            />

            {(statusFilter !== 'all' || networkFilter !== 'all' || storeFilter !== 'all' || dateFilter || searchQuery) && (
              <button
                onClick={() => {
                  setStatusFilter('all');
                  setNetworkFilter('all');
                  setStoreFilter('all');
                  setDateFilter('');
                  setSearchQuery('');
                }}
                className="p-2 rounded-2xl text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 transition-colors"
                title="Limpiar filtros"
              >
                <X className="w-4 h-4" />
              </button>
            )}

          </div>

        </div>
      </div>

      {/* Main Closure Bento Container */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Layers className="w-4 h-4" />
            </div>
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              Declaraciones de Cierre Registradas ({filteredClosures.length})
            </h3>
          </div>

          {/* View Mode Switcher & Admin Manager Button */}
          <div className="flex flex-wrap items-center gap-2">
            {userRole === 'master' && (
              <button
                onClick={() => setShowAdminManagerModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border text-xs font-bold transition-all bg-amber-950/80 border-amber-500/50 text-amber-300 hover:bg-amber-900 shadow-md shadow-amber-500/10"
              >
                <Crown className="w-4 h-4 text-amber-400" />
                <span>Directorio de Usuarios Master ({administrators.length})</span>
              </button>
            )}

            <div className="flex items-center bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs">
              <button
                onClick={() => setDisplayView('cards')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all ${
                  displayView === 'cards'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Tarjetas Compactas</span>
              </button>
              <button
                onClick={() => setDisplayView('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all ${
                  displayView === 'table'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Table className="w-3.5 h-3.5" />
                <span>Tabla Detallada</span>
              </button>
              <button
                onClick={() => setDisplayView('mini-report')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all ${
                  displayView === 'mini-report'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Scale className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mini Reporte Resultados</span>
              </button>
            </div>
          </div>
        </div>

        {displayView === 'mini-report' ? (
          <div className="p-4">
            <CashResultMiniReport
              closures={closures}
              stores={stores}
              networks={networks}
              onOpenClosure={(c) => setActiveClosure(c)}
            />
          </div>
        ) : filteredClosures.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <FileSpreadsheet className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm font-medium">
              No se encontraron cierres de caja con los criterios seleccionados.
            </p>
          </div>
        ) : displayView === 'cards' ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredClosures.map((closure) => (
              <ClosureCompactCard
                key={closure.id}
                closure={closure}
                userRole="admin"
                onOpenClosure={(c) => setActiveClosure(c)}
                onPrintClosure={onPrintClosure}
                onDeleteClosure={onDeleteClosure}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider border-b border-slate-800">
                  <th className="py-3 px-4">Código / Recibo</th>
                  <th className="py-3 px-4">Empresa / Sucursal</th>
                  <th className="py-3 px-4">Fecha / Turno</th>
                  <th className="py-3 px-4">Cajero</th>
                  <th className="py-3 px-4 text-right">Venta POS (Bs)</th>
                  <th className="py-3 px-4 text-right">Recaudado $</th>
                  <th className="py-3 px-4 text-center">Estado Cuadre</th>
                  <th className="py-3 px-4 text-center">Estado Record</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200">
                {filteredClosures.map((closure) => {
                  const m = closure.matrix;
                  const isPerfect = m.cuadreEstado === 'perfecto';
                  const isSurplus = m.cuadreEstado === 'sobrante';

                  return (
                    <tr
                      key={closure.id}
                      className="hover:bg-slate-800/50 transition-colors"
                    >
                      {/* Code */}
                      <td className="py-3 px-4 font-mono font-bold text-purple-300">
                        {closure.receiptCode}
                      </td>

                      {/* Store */}
                      <td className="py-3 px-4">
                        <span className="font-bold text-white block">{closure.storeName}</span>
                        <span className="text-[10px] text-slate-400 block">{closure.networkName}</span>
                      </td>

                      {/* Date & Shift */}
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-200 block">{formatDate(closure.date)}</span>
                        <span className="text-[10px] text-purple-400 uppercase block font-semibold">
                          {closure.shift}
                        </span>
                      </td>

                      {/* Cashier */}
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-200 block">{closure.cashierName}</span>
                        <span className="text-[10px] text-slate-400 block">{closure.registerNumber}</span>
                      </td>

                      {/* Venta POS */}
                      <td className="py-3 px-4 text-right font-bold text-slate-100">
                        {formatBs(closure.breakdown.ventaPosBs)}
                      </td>

                      {/* Recaudado USD */}
                      <td className="py-3 px-4 text-right font-bold text-indigo-300">
                        {formatUSD(m.totalUSD)}
                      </td>

                      {/* Square Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-1 rounded-full text-[10px] font-bold inline-block ${
                            isPerfect
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : isSurplus
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-rose-950 text-rose-300 border border-rose-800'
                          }`}
                        >
                          {isPerfect
                            ? 'CUADRADO ($0,00)'
                            : isSurplus
                            ? `SOBRANTE (+${formatUSD(m.diferenciaTotalFinalUSD)})`
                            : `FALTANTE (${formatUSD(m.diferenciaTotalFinalUSD)})`}
                        </span>
                      </td>

                      {/* Confirmation Status */}
                      <td className="py-3 px-4 text-center">
                        {closure.status === 'confirmado' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Confirmado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1 animate-pulse">
                            <Clock className="w-3 h-3" />
                            Pendiente
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => setActiveClosure(closure)}
                          className="px-3 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 border border-purple-500/40 text-xs font-semibold transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Abrir Cierre</span>
                        </button>

                        <button
                          onClick={() => onPrintClosure(closure)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors inline-flex"
                          title="Imprimir Voucher"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => {
                            if (confirm(`¿Está seguro de eliminar la declaración ${closure.receiptCode}?`)) {
                              onDeleteClosure(closure.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60 transition-colors inline-flex"
                          title="Eliminar Registro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal for detailed closure matrix inspection & edit */}
      {activeClosure && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-7xl my-auto max-h-[96vh] flex flex-col">
            <ClosureMatrixView
              closure={activeClosure}
              userRole="admin"
              adminPin={adminPin}
              administrators={administrators}
              onUpdateClosure={async (updated) => {
                await onUpdateClosure(updated);
                setActiveClosure(updated);
              }}
              onConfirmClosure={async (id, notes, confirmedBy) => {
                await onConfirmClosure(id, notes, confirmedBy);
                setActiveClosure(null);
              }}
              onClose={() => setActiveClosure(null)}
              onPrint={onPrintClosure}
            />
          </div>
        </div>
      )}

      {/* Modal for Admin Users Management */}
      {onAddAdmin && onUpdateAdmin && onDeleteAdmin && (
        <AdminManagerModal
          isOpen={showAdminManagerModal}
          onClose={() => setShowAdminManagerModal(false)}
          administrators={administrators}
          onAddAdmin={onAddAdmin}
          onUpdateAdmin={onUpdateAdmin}
          onDeleteAdmin={onDeleteAdmin}
        />
      )}

    </div>
  );
};
