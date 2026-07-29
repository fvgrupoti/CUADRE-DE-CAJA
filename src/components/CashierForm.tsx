/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Network,
  Store,
  PaymentBreakdown,
  ClosureRecord,
  ShiftType,
} from '../types';
import {
  getTodayDateString,
  generateReceiptCode,
  calculateClosureMatrix,
  formatDate,
} from '../utils/financial';
import { ClosureCompactCard } from './ClosureCompactCard';
import { ClosureMatrixView } from './ClosureMatrixView';
import { ClosureArchiveNavigator } from './ClosureArchiveNavigator';
import {
  EyeOff,
  Send,
  CheckCircle2,
  Calendar,
  Store as StoreIcon,
  User,
  Clock,
  Banknote,
  DollarSign,
  FileText,
  RotateCcw,
  Sparkles,
  Info,
  Building,
  PlusCircle,
  History,
  Search,
} from 'lucide-react';

interface CashierFormProps {
  networks: Network[];
  stores: Store[];
  closures?: ClosureRecord[];
  todayRate: number;
  onSubmitClosure: (closure: ClosureRecord) => Promise<void>;
  onUpdateClosure?: (closure: ClosureRecord) => Promise<void>;
  onConfirmClosure?: (closureId: string, adminNotes?: string) => Promise<void>;
  onPrintClosure?: (closure: ClosureRecord) => void;
}

export const CashierForm: React.FC<CashierFormProps> = ({
  networks,
  stores,
  closures = [],
  todayRate,
  onSubmitClosure,
  onUpdateClosure,
  onConfirmClosure,
  onPrintClosure,
}) => {
  // Navigation tab for Cashier
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');
  const [activeClosure, setActiveClosure] = useState<ClosureRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Section 7 Month / Day / Store Archive Navigator States for History Tab
  const now = new Date();
  const [archiveYear, setArchiveYear] = useState<number>(now.getFullYear());
  const [archiveMonth, setArchiveMonth] = useState<number>(now.getMonth());
  const [archiveDay, setArchiveDay] = useState<number | null>(null);
  const [archiveStoreId, setArchiveStoreId] = useState<string>('all');

  // Metadata state
  const [date, setDate] = useState<string>(getTodayDateString());
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>(
    networks[0]?.id || ''
  );
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [registerNumber, setRegisterNumber] = useState<string>('Caja 01');
  const [cashierName, setCashierName] = useState<string>('');
  const [shift, setShift] = useState<ShiftType>('mañana');
  const [notes, setNotes] = useState<string>('');

  // Financial Breakdown Inputs
  const [breakdown, setBreakdown] = useState<PaymentBreakdown>({
    ventaPosBs: 0,
    efectivoBs: 0,
    puntoBs: 0,
    pagoMovilBs: 0,
    casheaUSD: 0,
    zelleUSD: 0,
    paypalUSD: 0,
    binanceUSD: 0,
    deliveryUSD: 0,
    crucesOficinaUSD: 0,
    efectivoUSD: 0,
    dolaresPagadosUSD: 0,
    pagoMovilHechosUSD: 0,
    dolaresEntregarUSD: 0,
    deudaUSD: 0,
  });

  // UI status
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedClosure, setSubmittedClosure] = useState<ClosureRecord | null>(
    null
  );
  const [formError, setFormError] = useState<string>('');

  // Filter stores by selected network
  const filteredStores = stores.filter(
    (s) => s.networkId === selectedNetworkId && s.active
  );

  // Automatically select first store when network changes
  React.useEffect(() => {
    if (filteredStores.length > 0 && !filteredStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(filteredStores[0].id);
    }
  }, [selectedNetworkId, stores]);

  const handleInputChange = (field: keyof PaymentBreakdown, value: string) => {
    const num = parseFloat(value) || 0;
    setBreakdown((prev) => ({
      ...prev,
      [field]: num < 0 ? 0 : num,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!cashierName.trim()) {
      setFormError('Por favor ingresa el nombre del cajero responsable.');
      return;
    }
    if (!selectedStoreId) {
      setFormError('Por favor selecciona una empresa/tienda.');
      return;
    }

    setIsSubmitting(true);

    try {
      const selectedNet = networks.find((n) => n.id === selectedNetworkId);
      const selectedSt = stores.find((s) => s.id === selectedStoreId);

      const storeName = selectedSt?.name || 'Tienda';
      const networkName = selectedNet?.name || 'Red';
      const receiptCode = generateReceiptCode(storeName);

      // Perform backend matrix calculation (hidden from cashier in UI)
      const matrix = calculateClosureMatrix(breakdown, todayRate);

      const closure: ClosureRecord = {
        id: `cls-${Date.now()}`,
        receiptCode,
        date,
        networkId: selectedNetworkId,
        networkName,
        storeId: selectedStoreId,
        storeName,
        registerNumber,
        cashierName: cashierName.trim(),
        shift,
        exchangeRate: todayRate,
        breakdown,
        matrix,
        notes: notes.trim(),
        status: 'pendiente',
        createdAt: new Date().toISOString(),
      };

      await onSubmitClosure(closure);
      setSubmittedClosure(closure);
    } catch (err) {
      setFormError('Error al guardar el cierre de caja. Reintente por favor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedClosure(null);
    setNotes('');
    setBreakdown({
      ventaPosBs: 0,
      efectivoBs: 0,
      puntoBs: 0,
      pagoMovilBs: 0,
      casheaUSD: 0,
      zelleUSD: 0,
      paypalUSD: 0,
      binanceUSD: 0,
      deliveryUSD: 0,
      crucesOficinaUSD: 0,
      efectivoUSD: 0,
      dolaresPagadosUSD: 0,
      pagoMovilHechosUSD: 0,
      dolaresEntregarUSD: 0,
      deudaUSD: 0,
    });
  };

  // SUCCESS STATE (SISTEMA CIEGO POST-SUBMISSION)
  if (submittedClosure) {
    return (
      <div className="max-w-2xl mx-auto my-8 p-6 sm:p-8 bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl text-slate-100 text-center animate-in zoom-in-95 duration-200">
        <div className="w-20 h-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/10">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-emerald-950 text-emerald-300 border border-emerald-800/80 mb-3 inline-block">
          Captura Registrada
        </span>

        {/* CRITICAL SUCCESS MESSAGE AS REQUESTED BY PROMPT */}
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">
          Cierre registrado exitosamente para revisión administrativa
        </h2>

        <p className="text-sm text-slate-400 max-w-lg mx-auto mb-6">
          Su declaración de turno ha sido almacenada de forma segura en estado{' '}
          <strong className="text-amber-300 font-semibold">Pendiente de Confirmación</strong>.
          El supervisor administrativo verificará las coincidencias contables.
        </p>

        {/* Voucher Receipt Card */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-left mb-8 space-y-3 font-mono text-xs">
          <div className="flex justify-between items-center border-b border-slate-800 pb-2">
            <span className="text-slate-500">CÓDIGO DE RECIBO:</span>
            <span className="text-purple-400 font-bold text-sm">
              {submittedClosure.receiptCode}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">EMPRESA / TIENDA:</span>
            <span className="text-slate-200 font-medium">
              {submittedClosure.storeName} ({submittedClosure.networkName})
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">FECHA Y TURNO:</span>
            <span className="text-slate-200 font-medium">
              {submittedClosure.date} - Turno {submittedClosure.shift.toUpperCase()}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">CAJERO RESPONSABLE:</span>
            <span className="text-slate-200 font-medium">
              {submittedClosure.cashierName} ({submittedClosure.registerNumber})
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleResetForm}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm shadow-lg shadow-purple-600/30 transition-all active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Registrar Nuevo Cierre</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto my-6 px-4 sm:px-6">
      
      {/* Sub-navigation Tabs for Cashier */}
      <div className="flex items-center justify-between mb-6 bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl shadow-lg">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'new'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Nueva Declaración de Turno</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all ${
              activeTab === 'history'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Mis Cierres Guardados ({closures.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'history' ? (
        <div className="space-y-5">
          {/* Section 7 Month, Day and Store Archive Navigation for Cashier */}
          <ClosureArchiveNavigator
            selectedYear={archiveYear}
            selectedMonth={archiveMonth}
            selectedDay={archiveDay}
            selectedStoreId={archiveStoreId}
            networks={networks}
            stores={stores}
            onYearChange={(y) => setArchiveYear(y)}
            onMonthChange={(m) => setArchiveMonth(m)}
            onDayChange={(d) => setArchiveDay(d)}
            onStoreChange={(s) => setArchiveStoreId(s)}
            onResetFilters={() => {
              setArchiveStoreId('all');
              setArchiveDay(null);
              setSearchQuery('');
            }}
          />

          {/* Search filter for history */}
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por código, empresa o número de caja..."
              className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/80 transition-all"
            />
          </div>

          {closures.filter((c) => {
            // Store filter
            if (archiveStoreId !== 'all' && c.storeId !== archiveStoreId) return false;

            // Date filter
            if (c.date) {
              const parts = c.date.split('-');
              if (parts.length === 3) {
                const y = parseInt(parts[0], 10);
                const m = parseInt(parts[1], 10) - 1;
                const d = parseInt(parts[2], 10);

                if (y !== archiveYear) return false;
                if (m !== archiveMonth) return false;
                if (archiveDay !== null && d !== archiveDay) return false;
              }
            }

            // Search query
            if (searchQuery.trim()) {
              const q = searchQuery.toLowerCase();
              return (
                (c.receiptCode || '').toLowerCase().includes(q) ||
                (c.storeName || '').toLowerCase().includes(q) ||
                (c.cashierName || '').toLowerCase().includes(q)
              );
            }
            return true;
          }).length === 0 ? (
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-3">
              <History className="w-12 h-12 text-slate-600 mx-auto" />
              <p className="text-sm font-medium">No hay cierres de caja guardados que coincidan con los criterios.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {closures
                .filter((c) => {
                  // Store filter
                  if (archiveStoreId !== 'all' && c.storeId !== archiveStoreId) return false;

                  // Date filter
                  if (c.date) {
                    const parts = c.date.split('-');
                    if (parts.length === 3) {
                      const y = parseInt(parts[0], 10);
                      const m = parseInt(parts[1], 10) - 1;
                      const d = parseInt(parts[2], 10);

                      if (y !== archiveYear) return false;
                      if (m !== archiveMonth) return false;
                      if (archiveDay !== null && d !== archiveDay) return false;
                    }
                  }

                  // Search query
                  if (searchQuery.trim()) {
                    const q = searchQuery.toLowerCase();
                    return (
                      (c.receiptCode || '').toLowerCase().includes(q) ||
                      (c.storeName || '').toLowerCase().includes(q) ||
                      (c.cashierName || '').toLowerCase().includes(q)
                    );
                  }
                  return true;
                })
                .map((cls) => (
                  <ClosureCompactCard
                    key={cls.id}
                    closure={cls}
                    userRole="cajero"
                    onOpenClosure={(c) => setActiveClosure(c)}
                  />
                ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Sistema Ciego Info Header Bento Banner */}
          <div className="bg-gradient-to-r from-purple-950/90 via-slate-900 to-indigo-950/90 border border-purple-500/30 rounded-3xl p-5 sm:p-6 mb-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-36 h-36 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-13 h-13 rounded-2xl bg-purple-900/80 border border-purple-500/50 text-purple-300 flex items-center justify-center shrink-0 shadow-lg shadow-purple-950/50">
                  <EyeOff className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-black text-white tracking-tight">CAPTURA CIEGA DE TURNO (CAJERO)</h2>
                    <span className="px-2.5 py-0.5 text-[10px] font-black rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase">
                      Protegido
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 max-w-xl">
                    Declare todos los montos percibidos durante su jornada. Por políticas de auditoría, los balances y faltantes/sobrantes se procesan en la central administrativa.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {formError && (
            <div className="bg-rose-950/80 border border-rose-800 text-rose-200 p-4 rounded-2xl mb-6 text-xs font-bold flex items-center gap-2 shadow-lg">
              <Info className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Main Form Bento Grid Stack */}
          <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* SECTION 1: METADATA & LOCATION BENTO CARD */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Building className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
              1. Identificación y Sucursal
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            
            {/* Fecha */}
            <div>
              <label className="block font-medium text-slate-300 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Fecha del Cierre:</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
                required
              />
            </div>

            {/* Red */}
            <div>
              <label className="block font-medium text-slate-300 mb-1 flex items-center gap-1.5">
                <StoreIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Red Empresarial:</span>
              </label>
              <select
                value={selectedNetworkId}
                onChange={(e) => setSelectedNetworkId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
              >
                {networks.map((net) => (
                  <option key={net.id} value={net.id}>
                    {net.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Empresa / Tienda */}
            <div>
              <label className="block font-medium text-slate-300 mb-1 flex items-center gap-1.5">
                <StoreIcon className="w-3.5 h-3.5 text-slate-400" />
                <span>Empresa / Tienda:</span>
              </label>
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
                required
              >
                {filteredStores.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Número de Caja */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                Número de Caja:
              </label>
              <input
                type="text"
                value={registerNumber}
                onChange={(e) => setRegisterNumber(e.target.value)}
                placeholder="Ej. Caja 01"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
                required
              />
            </div>

            {/* Nombre del Cajero */}
            <div>
              <label className="block font-medium text-slate-300 mb-1 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Nombre del Cajero:</span>
              </label>
              <input
                type="text"
                value={cashierName}
                onChange={(e) => setCashierName(e.target.value)}
                placeholder="Nombre y Apellido"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
                required
              />
            </div>

            {/* Turno */}
            <div>
              <label className="block font-medium text-slate-300 mb-1 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Turno de Trabajo:</span>
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as ShiftType)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
              >
                <option value="mañana">Mañana</option>
                <option value="tarde">Tarde</option>
                <option value="noche">Noche</option>
                <option value="completo">Turno Completo</option>
              </select>
            </div>

          </div>
        </div>

        {/* SECTION 2: BOLÍVARES (BS) BENTO CARD */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Banknote className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                2. Declaración en Bolívares (Bs)
              </h3>
            </div>
            <span className="px-2.5 py-1 text-[10px] font-black rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
              Moneda Nacional (🇻🇪)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* 1. VENTA DEL DÍA POS */}
            <div className="sm:col-span-2 bg-amber-950/20 border border-amber-500/30 p-4 rounded-2xl">
              <label className="block font-bold text-amber-300 mb-1.5 text-xs">
                1. VENTA DEL DÍA (Monto Venta Esperada Sistema POS en Bs)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 font-bold text-amber-400 text-sm">
                  Bs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.ventaPosBs || ''}
                  onChange={(e) => handleInputChange('ventaPosBs', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-amber-500/50 rounded-xl pl-12 pr-3.5 py-2.5 text-base font-black text-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>
            </div>

            {/* 2. EFECTIVO Bs */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                2. EFECTIVO (Ingreso en Bs efectivo)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  Bs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.efectivoBs || ''}
                  onChange={(e) => handleInputChange('efectivoBs', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-11 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* 3. PUNTO DE VENTA Bs */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                3. PUNTO DE VENTA (Lote de tarjetas en Bs)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  Bs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.puntoBs || ''}
                  onChange={(e) => handleInputChange('puntoBs', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-11 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* 4. PAGO MÓVIL Bs */}
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-300 mb-1">
                4. PAGO MÓVIL (Transferencias recibidas en Bs)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  Bs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.pagoMovilBs || ''}
                  onChange={(e) => handleInputChange('pagoMovilBs', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-11 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: DIVISAS ($) BENTO CARD */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <DollarSign className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                3. Declaración en Divisas ($)
              </h3>
            </div>
            <span className="px-2.5 py-1 text-[10px] font-black rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800">
              Divisas & Digital (💵)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            
            {/* 5. CASHEA */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                5. CASHEA ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.casheaUSD || ''}
                  onChange={(e) => handleInputChange('casheaUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 6. ZELLE */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                6. ZELLE ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.zelleUSD || ''}
                  onChange={(e) => handleInputChange('zelleUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 7. PAYPAL */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                7. PAYPAL ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.paypalUSD || ''}
                  onChange={(e) => handleInputChange('paypalUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 8. BINANCE USDT */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                8. BINANCE (USDT) ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.binanceUSD || ''}
                  onChange={(e) => handleInputChange('binanceUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 9. DELIVERY */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                9. DELIVERY ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.deliveryUSD || ''}
                  onChange={(e) => handleInputChange('deliveryUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 10. CRUCES CON OFICINA */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                10. CRUCES CON OFICINA ($)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.crucesOficinaUSD || ''}
                  onChange={(e) => handleInputChange('crucesOficinaUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* 11. $ EFECTIVO */}
            <div className="sm:col-span-2 lg:col-span-3 bg-purple-950/30 border border-purple-500/30 p-3.5 rounded-xl">
              <label className="block font-bold text-purple-300 mb-1">
                11. $ EFECTIVO (Dólares Físicos Recibidos en Caja)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 font-bold text-purple-400 text-sm">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.efectivoUSD || ''}
                  onChange={(e) => handleInputChange('efectivoUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-purple-500/50 rounded-lg pl-8 pr-3 py-2 text-base font-bold text-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>

          </div>
        </div>

        {/* SECTION 4: RENGLONES ADICIONALES ($) BENTO CARD */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center text-pink-400">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                4. Renglones Adicionales y Egresos ($)
              </h3>
            </div>
            <span className="px-2.5 py-1 text-[10px] font-black rounded-full bg-pink-950 text-pink-300 border border-pink-800">
              Vueltos & Cuentas ($)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            
            {/* 12. DOLARES PAGADOS */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                12. DOLARES PAGADOS ($) (Vueltos/Egresos en divisas)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.dolaresPagadosUSD || ''}
                  onChange={(e) => handleInputChange('dolaresPagadosUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>
            </div>

            {/* 13. PAGO MOVIL HECHOS */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                13. PAGO MOVIL HECHOS ($ equiv) (Pagos a proveedores)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.pagoMovilHechosUSD || ''}
                  onChange={(e) => handleInputChange('pagoMovilHechosUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>
            </div>

            {/* 14. DOLARE POR ENTREGAR */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                14. DOLARE POR ENTREGAR ($) (Físicos retenidos a custodiar)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.dolaresEntregarUSD || ''}
                  onChange={(e) => handleInputChange('dolaresEntregarUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>
            </div>

            {/* 15. DEUDA */}
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                15. DEUDA ($) (Cuentas por cobrar / fias del turno)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 font-bold text-slate-400">
                  $
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={breakdown.deudaUSD || ''}
                  onChange={(e) => handleInputChange('deudaUSD', e.target.value)}
                  placeholder="0,00"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-8 pr-3 py-2 text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>
            </div>

          </div>
        </div>

        {/* SECTION 5: OBSERVATIONS & SUBMIT BENTO CARD */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
          <div>
            <label className="block text-xs font-black uppercase text-slate-300 mb-2 tracking-wider">
              Observaciones / Comentarios del Turno:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Indique cualquier detalle adicional sobre billetes, clientes o incidencias durante la jornada..."
              className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/80"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
              <EyeOff className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                Al enviar, su declaración se registra en captura ciega para auditoría.
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-xl shadow-purple-600/30 transition-all active:scale-95 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Guardando Cierre...' : 'Enviar Cierre de Caja'}</span>
            </button>
          </div>
        </div>

      </form>
      </>
      )}

      {/* Modal for detailed closure matrix view in Cashier Read-Only mode */}
      {activeClosure && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-7xl my-auto max-h-[96vh] flex flex-col">
            <ClosureMatrixView
              closure={activeClosure}
              userRole="cajero"
              onUpdateClosure={async (updated) => {
                if (onUpdateClosure) await onUpdateClosure(updated);
                setActiveClosure(updated);
              }}
              onConfirmClosure={async (id, notes) => {
                if (onConfirmClosure) await onConfirmClosure(id, notes);
                setActiveClosure(null);
              }}
              onClose={() => setActiveClosure(null)}
              onPrint={onPrintClosure}
            />
          </div>
        </div>
      )}

    </div>
  );
};
