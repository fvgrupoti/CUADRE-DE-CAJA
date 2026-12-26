/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ClosureRecord, AdminUser, Network, Store, AuditedDayRecord } from '../types';
import { formatBs, formatUSD } from '../utils/financial';
import { generateAndDownloadDailyExcel } from '../utils/excelExport';
import {
  Lock,
  Unlock,
  ShieldCheck,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  X,
  Calendar,
  Building2,
  DollarSign,
  Layers,
  Sparkles,
  Download,
} from 'lucide-react';

interface DayAuditVerificationModalProps {
  date: string;
  closures: ClosureRecord[];
  auditedRecord?: AuditedDayRecord | null;
  administrators: AdminUser[];
  userRole: 'master' | 'admin' | 'cajero';
  networks: Network[];
  stores: Store[];
  onConfirmAudit: (record: AuditedDayRecord) => void;
  onReopenDay?: (date: string, reopenerName: string, reason: string) => void;
  onClose: () => void;
}

export const DayAuditVerificationModal: React.FC<DayAuditVerificationModalProps> = ({
  date,
  closures,
  auditedRecord,
  administrators,
  userRole,
  networks,
  stores,
  onConfirmAudit,
  onReopenDay,
  onClose,
}) => {
  const [pin, setPin] = useState('');
  const [selectedAdminId, setSelectedAdminId] = useState<string>(
    administrators.length > 0 ? administrators[0].id : ''
  );
  const [auditNotes, setAuditNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Filter closures for this exact day
  const dayClosures = closures.filter((c) => c.date === date);
  const pendingClosures = dayClosures.filter((c) => c.status === 'pendiente');
  const confirmedClosures = dayClosures.filter((c) => c.status === 'confirmado');
  const rate = dayClosures.length > 0 ? dayClosures[0].exchangeRate : 62.5;

  const totalVentaBs = dayClosures.reduce((acc, c) => acc + (c.breakdown.ventaPosBs || 0), 0);
  const totalRecBs = dayClosures.reduce(
    (acc, c) => acc + (c.breakdown.efectivoBs || 0) + (c.breakdown.puntoBs || 0) + (c.breakdown.pagoMovilBs || 0),
    0
  );
  const totalRecUSD = dayClosures.reduce((acc, c) => acc + (c.matrix?.totalUSD || 0), 0);
  const totalDifUSD = dayClosures.reduce((acc, c) => acc + (c.matrix?.diferenciaTotalFinalUSD || 0), 0);

  const isAlreadyAudited = !!auditedRecord?.isAudited;

  const handleAuditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (dayClosures.length === 0) {
      setErrorMsg('No hay cierres registrados en esta fecha para auditar.');
      return;
    }

    // Authenticate Admin or Master
    const selectedAdmin = administrators.find((a) => a.id === selectedAdminId);
    if (!selectedAdmin) {
      setErrorMsg('Seleccione un usuario auditor válido.');
      return;
    }

    if (selectedAdmin.pin !== pin.trim()) {
      setErrorMsg('PIN o clave de seguridad incorrecta.');
      return;
    }

    setIsProcessing(true);

    try {
      const record: AuditedDayRecord = {
        date,
        isAudited: true,
        auditedAt: new Date().toISOString(),
        auditedBy: selectedAdmin.fullName,
        auditorId: selectedAdmin.id,
        auditorRole: selectedAdmin.role === 'master' ? 'master' : 'admin',
        totalClosures: dayClosures.length,
        totalVentaPOSBs: totalVentaBs,
        totalRecaudadoBs: totalRecBs,
        totalRecaudadoUSD: totalRecUSD,
        totalDiferenciaUSD: totalDifUSD,
        notes: auditNotes.trim() || 'Jornada auditada y cerrada formalmente.',
      };

      // 1. Save audit status in database & state
      onConfirmAudit(record);

      // 2. Generate and download the official 4-tab Excel file
      generateAndDownloadDailyExcel({
        date,
        closures: dayClosures,
        auditedRecord: record,
        networks,
        stores,
        auditorName: selectedAdmin.fullName,
        exchangeRate: rate,
      });

      setDownloadSuccess(true);
    } catch (err) {
      console.error('Error closing day:', err);
      setErrorMsg('Ocurrió un error al procesar el cierre de jornada y Excel.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReopenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (userRole !== 'master') {
      setErrorMsg('Solo un usuario con ROL MÁSTER puede reabrir una jornada auditada.');
      return;
    }

    const selectedAdmin = administrators.find((a) => a.id === selectedAdminId);
    if (!selectedAdmin || selectedAdmin.role !== 'master') {
      setErrorMsg('Debe seleccionar un usuario con nivel MÁSTER.');
      return;
    }

    if (selectedAdmin.pin !== pin.trim()) {
      setErrorMsg('PIN de Máster incorrecto.');
      return;
    }

    if (!reopenReason.trim()) {
      setErrorMsg('Debe ingresar un motivo justificado para reabrir la jornada.');
      return;
    }

    if (onReopenDay) {
      onReopenDay(date, selectedAdmin.fullName, reopenReason.trim());
      onClose();
    }
  };

  const handleManualExcelDownload = () => {
    generateAndDownloadDailyExcel({
      date,
      closures: dayClosures,
      auditedRecord,
      networks,
      stores,
      auditorName: auditedRecord?.auditedBy || 'Administrador',
      exchangeRate: rate,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className={`p-5 text-white flex items-center justify-between ${
          isAlreadyAudited
            ? 'bg-gradient-to-r from-emerald-900 via-slate-900 to-emerald-950 border-b border-emerald-500/40'
            : 'bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-950 border-b border-purple-500/40'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border shadow-lg ${
              isAlreadyAudited
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 shadow-emerald-500/20'
                : 'bg-purple-500/20 text-purple-300 border-purple-400/50 shadow-purple-500/20'
            }`}>
              {isAlreadyAudited ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-white border border-white/20">
                  Módulo 13 • Auditoría de Jornada
                </span>
                <span className="text-xs text-slate-300 font-mono">
                  {date}
                </span>
              </div>
              <h2 className="text-lg font-black tracking-tight text-white mt-0.5">
                {isAlreadyAudited ? 'Jornada Auditada y Cerrada Definitivamente' : 'Verificación Final y Cierre Definitivo de Jornada'}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Container */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-200 text-xs">
          
          {/* Day Financial Snapshot Bento */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Cajas</span>
              <div className="text-xl font-black text-white">{dayClosures.length}</div>
              <span className="text-[10px] text-slate-500 font-medium">
                {confirmedClosures.length} Confirmadas
              </span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-purple-400 block">Venta POS Bs</span>
              <div className="text-sm font-black text-purple-200 truncate">{formatBs(totalVentaBs)}</div>
              <span className="text-[10px] text-slate-500 font-mono">Tasa: Bs.{rate.toFixed(2)}</span>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3 space-y-1">
              <span className="text-[10px] uppercase font-bold text-indigo-400 block">Recaudado $</span>
              <div className="text-lg font-black text-indigo-200">{formatUSD(totalRecUSD)}</div>
              <span className="text-[10px] text-slate-500">Divisas directas</span>
            </div>

            <div className={`border rounded-2xl p-3 space-y-1 ${
              Math.abs(totalDifUSD) < 0.05
                ? 'bg-emerald-950/40 border-emerald-500/40'
                : totalDifUSD > 0
                ? 'bg-blue-950/40 border-blue-500/40'
                : 'bg-rose-950/40 border-rose-500/40'
            }`}>
              <span className="text-[10px] uppercase font-bold text-slate-300 block">Diferencia Final</span>
              <div className={`text-base font-black ${
                Math.abs(totalDifUSD) < 0.05
                  ? 'text-emerald-400'
                  : totalDifUSD > 0
                  ? 'text-blue-400'
                  : 'text-rose-400'
              }`}>
                {Math.abs(totalDifUSD) < 0.05 ? 'CUADRADO' : formatUSD(totalDifUSD)}
              </div>
              <span className="text-[10px] text-slate-400 font-medium">
                {Math.abs(totalDifUSD) < 0.05 ? 'Balance exacto' : totalDifUSD > 0 ? 'Sobrante neto' : 'Faltante neto'}
              </span>
            </div>
          </div>

          {/* Pending Closures Warning if any */}
          {!isAlreadyAudited && pendingClosures.length > 0 && (
            <div className="bg-amber-950/40 border border-amber-500/50 rounded-2xl p-4 flex items-start gap-3 text-amber-200">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="font-bold text-amber-300 text-xs">
                  Atención: Existen {pendingClosures.length} cierre(s) aún en estado "Pendiente"
                </h4>
                <p className="text-[11px] text-amber-200/80">
                  Al verificar y cerrar la jornada, el sistema consolidará automáticamente todos los registros del día bajo la firma del auditor y estampará el cierre contable definitivo.
                </p>
              </div>
            </div>
          )}

          {/* Already Audited Details Card */}
          {isAlreadyAudited ? (
            <div className="space-y-4">
              <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Jornada Auditada y Respaldada con Éxito</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300 text-xs">
                  <div>
                    <span className="text-slate-500">Auditor Responsable:</span>{' '}
                    <strong className="text-white">{auditedRecord?.auditedBy}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Fecha y Hora:</span>{' '}
                    <strong className="text-white font-mono">
                      {auditedRecord?.auditedAt ? new Date(auditedRecord.auditedAt).toLocaleString('es-VE') : 'N/A'}
                    </strong>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Notas de Auditoría:</span>{' '}
                    <span className="text-slate-200 italic">{auditedRecord?.notes || 'Sin observaciones.'}</span>
                  </div>
                </div>
              </div>

              {/* Triple Data Safety Guarantee */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h4 className="text-[11px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Estrategia de Triple Respaldo (Data Safety) Activa
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-emerald-400 font-bold block">✓ Nivel 1: Local</span>
                    <p className="text-slate-400">Persistencia reactiva en caché y navegador.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-indigo-400 font-bold block">✓ Nivel 2: Nube</span>
                    <p className="text-slate-400">Sincronización del estado de auditoría.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                    <span className="text-purple-400 font-bold block">✓ Nivel 3: Excel</span>
                    <p className="text-slate-400">Archivo .xlsx de 4 pestañas descargable.</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleManualExcelDownload}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Descargar Respaldo Excel (.xlsx)</span>
                </button>

                {userRole === 'master' && !showReopenForm && (
                  <button
                    type="button"
                    onClick={() => setShowReopenForm(true)}
                    className="w-full sm:w-auto px-4 py-3 rounded-2xl bg-amber-950/80 border border-amber-500/50 hover:bg-amber-900 text-amber-300 font-bold text-xs transition-all flex items-center justify-center gap-2"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Reabrir Jornada (Exclusivo Master)</span>
                  </button>
                )}
              </div>

              {/* Reopen Form for Master */}
              {showReopenForm && (
                <form onSubmit={handleReopenSubmit} className="bg-slate-950 border border-amber-500/40 rounded-2xl p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-amber-300 text-xs flex items-center gap-2">
                      <Unlock className="w-4 h-4" />
                      Reapertura de Jornada Cerrada (Nivel Master)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowReopenForm(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-300">
                      Usuario Máster que autoriza:
                    </label>
                    <select
                      value={selectedAdminId}
                      onChange={(e) => setSelectedAdminId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {administrators
                        .filter((a) => a.role === 'master')
                        .map((adm) => (
                          <option key={adm.id} value={adm.id}>
                            👑 {adm.fullName} (Master)
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-300">
                      PIN de Seguridad Master:
                    </label>
                    <input
                      type="password"
                      maxLength={12}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="Ingrese PIN"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-slate-300">
                      Motivo de la reapertura (Auditoría):
                    </label>
                    <textarea
                      rows={2}
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="Ej: Corrección de lote de punto no reportado por el cajero..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-white placeholder:text-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Confirmar Reapertura de la Jornada</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* Audit and Close Form */
            <form onSubmit={handleAuditSubmit} className="space-y-4">
              
              <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-purple-400" />
                  Estructura del Archivo de Respaldo Excel (.xlsx)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-purple-300 block">Pestaña 1: Resumen General</strong>
                    Tasa oficial, auditor, ventas y recaudación bimonetaria.
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-indigo-300 block">Pestaña 2: Detalle por Caja</strong>
                    Bloques independientes por tienda y matemática completa.
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-pink-300 block">Pestaña 3: Puntos y Lotes</strong>
                    Datáfonos desglosados por banco, lote, débito y crédito.
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-emerald-300 block">Pestaña 4: Bitácora de Auditoría</strong>
                    Registro inmutable de ajustes y justificaciones.
                  </div>
                </div>
              </div>

              {/* Auditor Selection */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  Auditor Responsable del Cierre:
                </label>
                <select
                  value={selectedAdminId}
                  onChange={(e) => setSelectedAdminId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-2xl px-4 py-2.5 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {administrators
                    .filter((a) => a.active)
                    .map((adm) => (
                      <option key={adm.id} value={adm.id}>
                        {adm.role === 'master' ? '👑' : '🛡️'} {adm.fullName} ({adm.role.toUpperCase()})
                      </option>
                    ))}
                </select>
              </div>

              {/* PIN Code */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  PIN o Clave de Seguridad del Auditor:
                </label>
                <input
                  type="password"
                  maxLength={12}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  className="w-full bg-slate-950 border border-slate-700 rounded-2xl px-4 py-2.5 text-white font-mono tracking-widest text-base focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  Observaciones / Dictamen de Cierre (Opcional):
                </label>
                <textarea
                  rows={2}
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  placeholder="Ej: Jornada cuadrada conforme sin diferencias en puntos de venta..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-2xl p-3 text-slate-100 placeholder:text-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs">
                  {errorMsg}
                </div>
              )}

              {downloadSuccess && (
                <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>¡Jornada auditada con éxito! Archivo Excel descargado.</span>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-xl shadow-purple-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {isProcessing ? 'Procesando Respaldo...' : '🔒 VERIFICAR Y CERRAR JORNADA DEL DÍA'}
                  </span>
                </button>
              </div>

            </form>
          )}

        </div>

      </div>
    </div>
  );
};
