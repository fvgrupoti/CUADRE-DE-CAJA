/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ClosureRecord, PaymentBreakdown, AdminUser, ClosureAuditEntry } from '../types';
import {
  calculateClosureMatrix,
  formatBs,
  formatUSD,
  formatDate,
} from '../utils/financial';
import { AdminPinModal } from './AdminPinModal';
import {
  FileSpreadsheet,
  CheckCircle2,
  Edit3,
  Save,
  Check,
  X,
  AlertTriangle,
  Building,
  User,
  Calendar,
  Clock,
  Printer,
  ShieldCheck,
  TrendingUp,
  Lock,
  History,
  UserCheck,
} from 'lucide-react';

interface ClosureMatrixViewProps {
  closure: ClosureRecord;
  userRole?: 'cajero' | 'admin' | 'master';
  adminPin?: string;
  administrators?: AdminUser[];
  onUpdateClosure: (updated: ClosureRecord) => Promise<void>;
  onConfirmClosure: (closureId: string, adminNotes?: string, confirmedBy?: string) => Promise<void>;
  onClose?: () => void;
  onPrint?: (closure: ClosureRecord) => void;
}

const formatBreakdownDiff = (oldB: PaymentBreakdown, newB: PaymentBreakdown, oldRate: number, newRate: number) => {
  const diffs: string[] = [];
  if (oldRate !== newRate) {
    diffs.push(`Tasa Cambiaria: Bs.${oldRate.toFixed(2)} ➔ Bs.${newRate.toFixed(2)}`);
  }
  const fieldLabels: Record<keyof PaymentBreakdown, string> = {
    ventaPosBs: 'Venta POS Bs',
    efectivoBs: 'Efectivo Bs',
    puntoBs: 'Punto Bs',
    pagoMovilBs: 'Pago Móvil Bs',
    casheaUSD: 'Cashea $',
    zelleUSD: 'Zelle $',
    paypalUSD: 'PayPal $',
    binanceUSD: 'Binance $',
    deliveryUSD: 'Delivery $',
    crucesOficinaUSD: 'Cruces Oficina $',
    efectivoUSD: 'Efectivo $',
    dolaresPagadosUSD: 'Dólares Pagados $',
    pagoMovilHechosUSD: 'Pago Móvil Hechos $',
    dolaresEntregarUSD: 'Dólares Entregar $',
    deudaUSD: 'Deuda $',
  };

  (Object.keys(fieldLabels) as (keyof PaymentBreakdown)[]).forEach((key) => {
    if (oldB[key] !== newB[key]) {
      const isBs = key.endsWith('Bs');
      const unit = isBs ? 'Bs.' : '$';
      diffs.push(`${fieldLabels[key]}: ${unit}${oldB[key]} ➔ ${unit}${newB[key]}`);
    }
  });

  return diffs.length > 0 ? diffs.join(' | ') : 'Sin cambios en valores numéricos';
};

export const ClosureMatrixView: React.FC<ClosureMatrixViewProps> = ({
  closure,
  userRole = 'admin',
  adminPin = 'admin123',
  administrators = [],
  onUpdateClosure,
  onConfirmClosure,
  onClose,
  onPrint,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editedBreakdown, setEditedBreakdown] = useState<PaymentBreakdown>({
    ...closure.breakdown,
  });
  const [editedRate, setEditedRate] = useState<number>(closure.exchangeRate);
  const [adminNotes, setAdminNotes] = useState<string>(closure.adminNotes || '');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showAuditLog, setShowAuditLog] = useState<boolean>(false);

  // Security Modal state for Admin PIN requirement
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinModalMode, setPinModalMode] = useState<'confirm' | 'edit'>('confirm');

  // Recalculate matrix live if editing
  const currentMatrix = isEditing
    ? calculateClosureMatrix(editedBreakdown, editedRate)
    : closure.matrix;

  const handleFieldChange = (field: keyof PaymentBreakdown, val: string) => {
    const num = parseFloat(val) || 0;
    setEditedBreakdown((prev) => ({
      ...prev,
      [field]: num < 0 ? 0 : num,
    }));
  };

  const handleStartEditing = () => {
    setIsEditing(true);
  };

  const handleSaveEdits = () => {
    // Open authentication modal requiring admin identification and reason
    setPinModalMode('edit');
    setShowPinModal(true);
  };

  const executeSaveWithAuth = async (adminName?: string, reason?: string, adminId?: string) => {
    setIsSaving(true);
    try {
      const newMatrix = calculateClosureMatrix(editedBreakdown, editedRate);
      const diffDetails = formatBreakdownDiff(
        closure.breakdown,
        editedBreakdown,
        closure.exchangeRate,
        editedRate
      );

      const newAuditEntry: ClosureAuditEntry = {
        id: 'aud-' + Date.now(),
        adminId: adminId,
        adminName: adminName || 'Administrador Autorizado',
        timestamp: new Date().toISOString(),
        reason: reason || 'Modificación manual de cifras en cierre de caja',
        details: diffDetails,
      };

      const existingLogs = closure.auditLog || [];
      const updatedClosure: ClosureRecord = {
        ...closure,
        exchangeRate: editedRate,
        breakdown: editedBreakdown,
        matrix: newMatrix,
        adminNotes: adminNotes.trim(),
        auditLog: [newAuditEntry, ...existingLogs],
      };

      await onUpdateClosure(updatedClosure);
      setIsEditing(false);
    } catch (e) {
      console.error('Failed to update closure:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirm = () => {
    setPinModalMode('confirm');
    setShowPinModal(true);
  };

  const executeConfirmWithAuth = async (adminName?: string, reason?: string, adminId?: string) => {
    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const validAdminName = adminName || 'Administrador Autorizado';

      if (isEditing) {
        const newMatrix = calculateClosureMatrix(editedBreakdown, editedRate);
        const updatedClosure: ClosureRecord = {
          ...closure,
          exchangeRate: editedRate,
          breakdown: editedBreakdown,
          matrix: newMatrix,
          adminNotes: adminNotes.trim(),
          status: 'confirmado',
          confirmedBy: validAdminName,
          confirmedByAdminId: adminId,
          confirmedAt: nowIso,
        };
        await onUpdateClosure(updatedClosure);
      }
      
      await onConfirmClosure(closure.id, adminNotes, validAdminName);
      if (onClose) onClose();
    } catch (e) {
      console.error('Failed to confirm closure:', e);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden w-full max-w-full text-slate-900 flex flex-col max-h-[92vh]">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-white shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-600/30 border border-purple-400/30 flex items-center justify-center text-purple-300 shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold text-purple-300 bg-purple-950 px-2 py-0.5 rounded border border-purple-800">
                {closure.receiptCode}
              </span>
              {closure.status === 'confirmado' ? (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  CUADRE CONFIRMADO
                  {closure.confirmedBy && (
                    <span className="ml-1 pl-1 border-l border-emerald-500/40 text-white font-extrabold">
                      ({closure.confirmedBy})
                    </span>
                  )}
                </span>
              ) : (
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  PENDIENTE DE REVISIÓN
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
              Matriz Financiera de Cuadre de Caja
            </h2>
          </div>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-1.5">
          {onPrint && (
            <button
              onClick={() => onPrint(closure)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-400" />
              <span>Imprimir</span>
            </button>
          )}

          {userRole === 'admin' && (
            <>
              {isEditing ? (
                <button
                  onClick={handleSaveEdits}
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 transition-all"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
              ) : (
                <button
                  onClick={handleStartEditing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-600/30 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
              )}
            </>
          )}

          {userRole === 'cajero' && (
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700">
              Modo Lectura
            </span>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Info Metadata Strip */}
      <div className="bg-slate-950/90 px-4 sm:px-5 py-2 border-b border-slate-800/80 text-xs text-slate-300 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 shrink-0">
        <div>
          <span className="text-slate-500 font-bold block text-[10px]">EMPRESA / RED:</span>
          <span className="font-extrabold text-slate-100">{closure.storeName}</span>
          <span className="text-[10px] font-bold text-purple-400 block">{closure.networkName}</span>
        </div>
        <div>
          <span className="text-slate-500 font-bold block text-[10px]">FECHA & TURNO:</span>
          <span className="font-extrabold text-slate-100">{formatDate(closure.date)}</span>
          <span className="text-[10px] font-bold text-slate-400 block uppercase">Turno {closure.shift}</span>
        </div>
        <div>
          <span className="text-slate-500 font-bold block text-[10px]">CAJERO & CAJA:</span>
          <span className="font-extrabold text-slate-100">{closure.cashierName}</span>
          <span className="text-[10px] font-bold text-slate-400 block">{closure.registerNumber}</span>
        </div>
        <div>
          <span className="text-slate-500 font-bold block text-[10px]">TASA DEL DÍA (BS/$):</span>
          {isEditing ? (
            <input
              type="number"
              step="0.01"
              value={editedRate}
              onChange={(e) => setEditedRate(parseFloat(e.target.value) || 1)}
              className="w-20 bg-slate-900 border border-purple-500/80 rounded px-1.5 py-0.5 text-emerald-400 font-black text-xs"
            />
          ) : (
            <span className="font-black text-emerald-400 text-xs sm:text-sm">
              Bs. {closure.exchangeRate.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      {/* EXCEL SPREADSHEET REPRESENTATION */}
      <div className="p-2.5 sm:p-4 bg-slate-100 overflow-y-auto overflow-x-auto flex-1 min-h-0">
        <div className="w-full min-w-[500px] bg-white border border-slate-300 rounded-xl shadow-sm overflow-hidden font-sans text-xs">
          
          {/* Table Header */}
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-800 text-white text-left text-xs uppercase font-bold tracking-wider">
                <th className="py-2 px-3 border-r border-slate-700 w-10 text-center">#</th>
                <th className="py-2 px-3 border-r border-slate-700">DESCRIPCIÓN DEL CONCEPTO / MÉTODOS</th>
                <th className="py-2 px-3 text-right border-r border-slate-700 w-36 sm:w-44">VALOR EN BS (VEF)</th>
                <th className="py-2 px-3 text-right w-36 sm:w-44">VALOR EN $ (USD)</th>
              </tr>
            </thead>
            <tbody>
              
              {/* --- SECTION 1: BS SECTION --- */}
              <tr className="bg-slate-200/90 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                <td colSpan={4} className="py-1.5 px-3 border-b border-slate-300">
                  [SECCIÓN BOLÍVARES (BS)]
                </td>
              </tr>

              {/* 1. VENTA DEL DIA POS (YELLOW HIGHLIGHT) */}
              <tr className="bg-[#fef3c7] hover:bg-amber-100 border-b border-amber-200 transition-colors">
                <td className="py-1.5 px-3 font-bold text-center border-r border-amber-200 text-amber-900">1</td>
                <td className="py-1.5 px-3 font-bold text-amber-950 border-r border-amber-200">
                  VENTA DEL DÍA (Sistema POS - Monto Base Esperado)
                </td>
                <td className="py-1.5 px-3 text-right font-black text-amber-950 border-r border-amber-200">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.ventaPosBs}
                      onChange={(e) => handleFieldChange('ventaPosBs', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right bg-white border border-amber-400 rounded px-1.5 py-0.5 font-bold text-amber-950"
                    />
                  ) : (
                    formatBs(closure.breakdown.ventaPosBs)
                  )}
                </td>
                <td className="py-1.5 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* 2. EFECTIVO BS */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">2</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  EFECTIVO (Ingreso en Bs)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.efectivoBs}
                      onChange={(e) => handleFieldChange('efectivoBs', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatBs(closure.breakdown.efectivoBs)
                  )}
                </td>
                <td className="py-1 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* 3. PUNTO DE VENTA */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">3</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  PUNTO DE VENTA (Ingreso en Bs)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.puntoBs}
                      onChange={(e) => handleFieldChange('puntoBs', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatBs(closure.breakdown.puntoBs)
                  )}
                </td>
                <td className="py-1 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* 4. PAGO MOVIL */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">4</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  PAGO MOVIL (Ingreso en Bs)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.pagoMovilBs}
                      onChange={(e) => handleFieldChange('pagoMovilBs', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatBs(closure.breakdown.pagoMovilBs)
                  )}
                </td>
                <td className="py-1 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* --> TOTAL BS (PASTEL VIOLET/PINK HIGHLIGHT) */}
              <tr className="bg-[#f3e8ff] border-y-2 border-purple-300 font-bold text-purple-950">
                <td className="py-1.5 px-3 text-center border-r border-purple-200">➔</td>
                <td className="py-1.5 px-3 border-r border-purple-200">
                  {userRole === 'cajero' ? 'TOTAL BS' : 'TOTAL BS (EFECTIVO + PUNTO + PAGO MOVIL)'}
                </td>
                <td className="py-1.5 px-3 text-right border-r border-purple-200 text-xs sm:text-sm font-black text-purple-900">
                  {formatBs(currentMatrix.totalBs)}
                </td>
                <td className="py-1.5 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* --> DIFERENCIA BS */}
              <tr className="bg-slate-50 border-b border-slate-300">
                <td className="py-1.5 px-3 text-center border-r border-slate-200 font-bold text-slate-500">➔</td>
                <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-700">
                  {userRole === 'cajero' ? 'RESTANTE VENTA BS' : 'RESTANTE VENTA BS (VENTA POS - EFECTIVO - PUNTO DE VENTA - PAGO MÓVIL)'}
                </td>
                <td className={`py-1.5 px-3 text-right border-r border-slate-200 font-bold ${
                  currentMatrix.diferenciaBs < 0 ? 'text-rose-600' : 'text-slate-800'
                }`}>
                  {formatBs(currentMatrix.diferenciaBs)}
                </td>
                <td className="py-1.5 px-3 text-right text-slate-400 font-mono">-</td>
              </tr>

              {/* --> CONVERSIÓN A $ */}
              <tr className="bg-slate-100 border-b border-slate-300">
                <td className="py-1.5 px-3 text-center border-r border-slate-200 font-bold text-purple-600">➔</td>
                <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-800">
                  {userRole === 'cajero' ? 'CONVERSIÓN A $ ($)' : 'CONVERSIÓN A $ ($) (RESTANTE BS / TASA CAMBIARIA DEL DÍA)'}
                </td>
                <td className="py-1.5 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className={`py-1.5 px-3 text-right font-black ${
                  currentMatrix.conversionUSD < 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}>
                  {formatUSD(currentMatrix.conversionUSD)}
                </td>
              </tr>


              {/* --- SECTION 2: DIVISAS ($) --- */}
              <tr className="bg-slate-200/90 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                <td colSpan={4} className="py-1.5 px-3 border-b border-slate-300">
                  [SECCIÓN DIVISAS ($)]
                </td>
              </tr>

              {/* 5. CASHEA */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">5</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  CASHEA ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.casheaUSD}
                      onChange={(e) => handleFieldChange('casheaUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.casheaUSD)
                  )}
                </td>
              </tr>

              {/* 6. ZELLE */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">6</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  ZELLE ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.zelleUSD}
                      onChange={(e) => handleFieldChange('zelleUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.zelleUSD)
                  )}
                </td>
              </tr>

              {/* 7. PAYPAL */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">7</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  PAYPAL ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.paypalUSD}
                      onChange={(e) => handleFieldChange('paypalUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.paypalUSD)
                  )}
                </td>
              </tr>

              {/* 8. BINANCE USDT */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">8</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  BINANCE (USDT) ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.binanceUSD}
                      onChange={(e) => handleFieldChange('binanceUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.binanceUSD)
                  )}
                </td>
              </tr>

              {/* 9. DELIVERY */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">9</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  DELIVERY ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.deliveryUSD}
                      onChange={(e) => handleFieldChange('deliveryUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.deliveryUSD)
                  )}
                </td>
              </tr>

              {/* 10. CRUCES CON OFICINA */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">10</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  CRUCES CON OFICINA ($)
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.crucesOficinaUSD}
                      onChange={(e) => handleFieldChange('crucesOficinaUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.crucesOficinaUSD)
                  )}
                </td>
              </tr>

              {/* 11. $ EFECTIVO */}
              <tr className="border-b border-slate-200 bg-purple-50 hover:bg-purple-100/60 transition-colors">
                <td className="py-1.5 px-3 text-center border-r border-purple-200 text-purple-700 font-bold">11</td>
                <td className="py-1.5 px-3 border-r border-purple-200 font-bold text-purple-950">
                  $ EFECTIVO (Dólares Físicos Recibidos en Caja)
                </td>
                <td className="py-1.5 px-3 text-right border-r border-purple-200 text-slate-400 font-mono">-</td>
                <td className="py-1.5 px-3 text-right font-bold text-purple-950">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.efectivoUSD}
                      onChange={(e) => handleFieldChange('efectivoUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right bg-white border border-purple-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.efectivoUSD)
                  )}
                </td>
              </tr>

              {/* --> TOTAL $ (PASTEL VIOLET/PINK HIGHLIGHT) */}
              <tr className="bg-[#f3e8ff] border-y-2 border-purple-300 font-bold text-purple-950">
                <td className="py-1.5 px-3 text-center border-r border-purple-200">➔</td>
                <td className="py-1.5 px-3 border-r border-purple-200">
                  {userRole === 'cajero' ? 'TOTAL $' : 'TOTAL $ (SUMA DE MÉTODOS EN DIVISAS 5 A 11)'}
                </td>
                <td className="py-1.5 px-3 text-right border-r border-purple-200 text-slate-400 font-mono">-</td>
                <td className="py-1.5 px-3 text-right text-xs sm:text-sm font-black text-purple-900">
                  {formatUSD(currentMatrix.totalUSD)}
                </td>
              </tr>

              {/* --> DIFERENCIA CONSOLIDADA DIVISAS ($) */}
              <tr className="bg-slate-100 border-b border-slate-300">
                <td className="py-1.5 px-3 text-center border-r border-slate-200 font-bold text-indigo-600">➔</td>
                <td className="py-1.5 px-3 border-r border-slate-200 font-bold text-slate-800">
                  {userRole === 'cajero' ? 'DIFERENCIA CONSOLIDADA DIVISAS ($)' : 'DIFERENCIA CONSOLIDADA DIVISAS ($) (TOTAL $ - CONVERSIÓN A $)'}
                </td>
                <td className="py-1.5 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className={`py-1.5 px-3 text-right font-black text-xs sm:text-sm ${
                  currentMatrix.diferenciaConsolidadaUSD < 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}>
                  {formatUSD(currentMatrix.diferenciaConsolidadaUSD)}
                </td>
              </tr>


              {/* --- SECTION 3: RENGLONES ADICIONALES Y CUADRE FINAL ($) --- */}
              <tr className="bg-slate-200/90 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                <td colSpan={4} className="py-1.5 px-3 border-b border-slate-300">
                  [RENGLONES ADICIONALES Y CUADRE FINAL ($)]
                </td>
              </tr>

              {/* 12. DOLARES PAGADOS */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">12</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  {userRole === 'cajero' ? '12. DÓLARES PAGADOS ($) (Vueltos / Egresos en Divisas)' : '12. DÓLARES PAGADOS ($) (+ SUMA: Vueltos / Egresos en Divisas)'}
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.dolaresPagadosUSD}
                      onChange={(e) => handleFieldChange('dolaresPagadosUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.dolaresPagadosUSD)
                  )}
                </td>
              </tr>

              {/* 13. PAGO MOVIL HECHOS */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">13</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  {userRole === 'cajero' ? '13. PAGO MÓVIL HECHOS ($ equiv) (Egresos por Pago Móvil)' : '13. PAGO MÓVIL HECHOS ($ equiv) (- RESTA: Egresos por Pago Móvil)'}
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.pagoMovilHechosUSD}
                      onChange={(e) => handleFieldChange('pagoMovilHechosUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.pagoMovilHechosUSD)
                  )}
                </td>
              </tr>

              {/* 14. DOLARE POR ENTREGAR */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">14</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  {userRole === 'cajero' ? '14. DÓLARES POR ENTREGAR ($) (Físico retenido a custodiar)' : '14. DÓLARES POR ENTREGAR ($) (- RESTA: Físico retenido a custodiar)'}
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.dolaresEntregarUSD}
                      onChange={(e) => handleFieldChange('dolaresEntregarUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.dolaresEntregarUSD)
                  )}
                </td>
              </tr>

              {/* 15. DEUDA */}
              <tr className="border-b border-slate-200 hover:bg-slate-50">
                <td className="py-1 px-3 text-center border-r border-slate-200 text-slate-500">15</td>
                <td className="py-1 px-3 border-r border-slate-200 font-medium text-slate-800">
                  {userRole === 'cajero' ? '15. DEUDA ($) (Cuentas por cobrar / fias del turno)' : '15. DEUDA ($) (- RESTA: Cuentas por cobrar / fias del turno)'}
                </td>
                <td className="py-1 px-3 text-right border-r border-slate-200 text-slate-400 font-mono">-</td>
                <td className="py-1 px-3 text-right font-semibold text-slate-800">
                  {isEditing ? (
                    <input
                      type="number"
                      step="0.01"
                      value={editedBreakdown.deudaUSD}
                      onChange={(e) => handleFieldChange('deudaUSD', e.target.value)}
                      className="w-full max-w-[130px] ml-auto block text-right border border-slate-300 rounded px-1.5 py-0.5"
                    />
                  ) : (
                    formatUSD(closure.breakdown.deudaUSD)
                  )}
                </td>
              </tr>

              {/* --> DIFERENCIA / TOTAL FINAL ($) (HIGHLIGHTED ROW WITH RESULT BADGE) */}
              {userRole === 'cajero' && closure.status === 'pendiente' ? (
                <tr className="bg-slate-200 border-t-2 border-slate-400 text-slate-800 font-bold">
                  <td className="py-2 px-3 text-center font-black">🔒</td>
                  <td className="py-2 px-3 text-xs font-black uppercase tracking-wider" colSpan={3}>
                    <div className="flex items-center justify-between gap-2">
                      <span>AUDITORÍA EN REVISIÓN (Captura Ciega de Turno)</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-600 text-white">
                        Resultado Restringido
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr className={`border-t-4 ${
                  currentMatrix.cuadreEstado === 'perfecto'
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                    : currentMatrix.cuadreEstado === 'sobrante'
                    ? 'bg-amber-100 border-amber-500 text-amber-950'
                    : 'bg-rose-100 border-rose-500 text-rose-950'
                }`}>
                  <td className="py-2 px-3 text-center font-black text-sm sm:text-base border-r border-current">★</td>
                  <td className="py-2 px-3 font-black text-xs sm:text-sm border-r border-current uppercase tracking-wider flex items-center justify-between">
                    <span>DIFERENCIA / TOTAL FINAL ($)</span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-black uppercase ${
                      currentMatrix.cuadreEstado === 'perfecto'
                        ? 'bg-emerald-600 text-white'
                        : currentMatrix.cuadreEstado === 'sobrante'
                        ? 'bg-amber-600 text-white'
                        : 'bg-rose-600 text-white'
                    }`}>
                      {currentMatrix.cuadreEstado === 'perfecto'
                        ? 'CUADRE PERFECTO ($0,00)'
                        : currentMatrix.cuadreEstado === 'sobrante'
                        ? `SOBRANTE (+${formatUSD(currentMatrix.diferenciaTotalFinalUSD)})`
                        : `FALTANTE (${formatUSD(currentMatrix.diferenciaTotalFinalUSD)})`}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right border-r border-current text-slate-400 font-mono">-</td>
                  <td className="py-2 px-3 text-right font-black text-sm sm:text-base tracking-tight">
                    {formatUSD(currentMatrix.diferenciaTotalFinalUSD)}
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>
      </div>

      {/* Admin Notes & Sign Off */}
      <div className="p-3.5 sm:p-4 bg-slate-900 border-t border-slate-800 text-slate-200 text-xs space-y-2.5 shrink-0">
        <div>
          <label className="block font-semibold text-slate-300 mb-1 text-[11px]">
            Notas de Auditoría Administrativa / Observaciones de Cuadre:
          </label>
          <textarea
            rows={1}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            disabled={userRole === 'cajero'}
            placeholder={userRole === 'cajero' ? "Sin notas adicionales." : "Añada comentarios sobre el cuadre, justificativo de diferencias o autorización..."}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-70 disabled:cursor-not-allowed"
          />
        </div>

        {closure.status === 'confirmado' && (
          <div className="bg-emerald-950/40 border border-emerald-800/60 p-2.5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-emerald-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs">
                Confirmado por: <strong className="text-white font-extrabold">{closure.confirmedBy || 'Administrador'}</strong>
                {closure.confirmedAt && (
                  <span className="text-emerald-400/80 ml-2">
                    el {new Date(closure.confirmedAt).toLocaleString('es-VE')}
                  </span>
                )}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-500/20 border border-emerald-500/40 text-emerald-200">
              Validado Formalmente
            </span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
          <div className="text-[10px] text-slate-400 italic">
            * Modelo matemático oficial FV GRUPO. Tasa de conversión: {closure.exchangeRate} Bs/$.
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {userRole !== 'cajero' && closure.status !== 'confirmado' && (
              <button
                onClick={handleConfirm}
                disabled={isSaving}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl font-extrabold text-xs bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/30 transition-all active:scale-95 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>Confirmar Cuadre de Caja</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bitácora de Ediciones y Modificaciones (Trazabilidad) - Collapsible */}
      <div className="px-3.5 py-2 bg-slate-950 border-t border-slate-800 shrink-0">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowAuditLog(!showAuditLog)}
            className="flex items-center gap-2 text-purple-400 hover:text-purple-300 text-xs font-bold transition-colors"
          >
            <History className="w-4 h-4" />
            <span>Bitácora de Ediciones y Modificaciones ({(closure.auditLog || []).length})</span>
            <span className="text-[10px] text-slate-500 font-normal">
              {showAuditLog ? '(Haga clic para ocultar)' : '(Haga clic para expandir)'}
            </span>
          </button>
          <span className="text-[10px] font-bold text-slate-400 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
            {(closure.auditLog || []).length} Evento(s)
          </span>
        </div>

        {showAuditLog && (
          <div className="mt-3 space-y-2 max-h-36 overflow-y-auto pr-1">
            {(!closure.auditLog || closure.auditLog.length === 0) ? (
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-center text-slate-500 text-xs">
                No se han registrado modificaciones administrativas posteriores en esta declaración de caja.
              </div>
            ) : (
              closure.auditLog.map((entry) => (
                <div key={entry.id} className="bg-slate-900/90 border border-slate-800/80 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 font-bold text-purple-300">
                      <UserCheck className="w-3.5 h-3.5 text-purple-400" />
                      <span>{entry.adminName}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                      <Clock className="w-3 h-3 text-slate-500" />
                      <span>{new Date(entry.timestamp).toLocaleString('es-VE')}</span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-200 bg-slate-950/80 p-2 rounded-lg border border-slate-800">
                    <span className="text-purple-400 font-bold block text-[10px] uppercase">Motivo:</span>
                    {entry.reason}
                  </div>
                  {entry.details && (
                    <div className="text-[10px] text-slate-300 font-mono bg-slate-950/40 p-1.5 rounded border border-slate-800/60">
                      {entry.details}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Admin Security PIN Modal for Closure Confirmation / Edits */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onSuccess={(adminName, reason, adminId) => {
          setShowPinModal(false);
          if (pinModalMode === 'edit') {
            executeSaveWithAuth(adminName, reason, adminId);
          } else {
            executeConfirmWithAuth(adminName, reason, adminId);
          }
        }}
        requiredPin={adminPin}
        administrators={administrators}
        requireReason={pinModalMode === 'edit'}
        title={
          pinModalMode === 'edit'
            ? 'Autorización de Edición de Caja'
            : 'Confirmación y Consolidación de Caja'
        }
        description={
          pinModalMode === 'edit'
            ? 'Seleccione su usuario, ingrese su clave personal y el motivo de la modificación.'
            : 'Seleccione el usuario administrador que valida y consolida este cierre de caja.'
        }
      />

    </div>
  );
};
