/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  OdooConfig,
  OdooConfigUpdate,
  OdooPaymentLine,
  OdooSessionRecord,
  UserRole,
} from '../types';
import { StorageService } from '../services/storage';
import {
  calculateOdooReconciliation,
  formatBs,
  formatUSD,
  formatDate,
  roundCents,
  downloadSafeCSV,
} from '../utils/financial';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Clock,
  Settings,
  ArrowLeft,
  Save,
  Check,
  Search,
  PlugZap,
  Webhook,
  Download,
  Trash2,
  Link2,
  Copy,
  Layers,
} from 'lucide-react';

interface OdooReconciliationPanelProps {
  userRole: UserRole;
  sessions: OdooSessionRecord[];
  onSessionsChange: (sessions: OdooSessionRecord[]) => void;
}

export const OdooReconciliationPanel: React.FC<OdooReconciliationPanelProps> = ({
  userRole,
  sessions,
  onSessionsChange,
}) => {
  const isMaster = userRole === 'master';
  const [subTab, setSubTab] = useState<'sessions' | 'config'>('sessions');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  // Sync & filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [syncSessionInput, setSyncSessionInput] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pendiente' | 'conciliado'>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Line-by-line editing state for the active session
  const [draftLines, setDraftLines] = useState<OdooPaymentLine[]>([]);
  const [autoConvert, setAutoConvert] = useState<boolean>(true);
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Odoo Config states
  const [config, setConfig] = useState<OdooConfig | null>(null);
  const [cfgUrl, setCfgUrl] = useState('https://erp.pruebas.fvgrupoempresarial.com');
  const [cfgDb, setCfgDb] = useState('');
  const [cfgUser, setCfgUser] = useState('');
  const [cfgApiKey, setCfgApiKey] = useState('');
  const [cfgBsField, setCfgBsField] = useState('amount_bs');
  const [cfgCompanyIds, setCfgCompanyIds] = useState('2');
  const [cfgWebhookSecret, setCfgWebhookSecret] = useState('');
  const [cfgEnabled, setCfgEnabled] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    serverVersion?: string;
    detectedBsFields?: string[];
    error?: string;
  } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  // Load Odoo config on mount
  useEffect(() => {
    StorageService.getOdooConfig()
      .then((cfg) => {
        setConfig(cfg);
        setCfgUrl(cfg.url || 'https://erp.pruebas.fvgrupoempresarial.com');
        setCfgDb(cfg.database || '');
        setCfgUser(cfg.username || '');
        setCfgBsField(cfg.bsAmountField || 'amount_bs');
        setCfgCompanyIds((cfg.companyIds || []).join(','));
        setCfgEnabled(cfg.enabled);
      })
      .catch(() => undefined);
  }, []);

  // Hydrate reconciliation draft when opening a session
  useEffect(() => {
    if (selectedSession) {
      setDraftLines(selectedSession.lines.map((l) => ({ ...l })));
      setAdminNotes(selectedSession.adminNotes || '');
    }
  }, [selectedSession?.id]);

  // Live recalculated reconciliation preview
  const liveCalc = useMemo(() => {
    return calculateOdooReconciliation(draftLines);
  }, [draftLines]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (statusFilter !== 'all' && s.reconciliationStatus !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.sessionName.toLowerCase().includes(q) ||
          s.companyName.toLowerCase().includes(q) ||
          s.posConfigName.toLowerCase().includes(q) ||
          s.cashierName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sessions, statusFilter, searchQuery]);

  const handleSyncFromOdoo = async () => {
    setIsSyncing(true);
    setBannerMsg(null);
    try {
      const res = await StorageService.syncOdooSessions({
        sessionName: syncSessionInput.trim() || undefined,
        limit: 20,
      });
      onSessionsChange(res.sessions);
      setBannerMsg({
        type: 'ok',
        text: `Sincronización completada: ${res.syncedCount} sesión(es) importada(s) desde Odoo POS.`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo sincronizar con Odoo.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const updateLineValue = (
    idx: number,
    currency: 'usd' | 'bs',
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    const val = Number.isFinite(parsed) ? parsed : 0;
    const rate = liveCalc.impliedRate > 0 ? liveCalc.impliedRate : 0;

    setDraftLines((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        if (currency === 'usd') {
          return {
            ...line,
            declaredUSD: val,
            declaredBs: autoConvert && rate > 0 ? roundCents(val * rate) : line.declaredBs,
          };
        }
        return {
          ...line,
          declaredBs: val,
          declaredUSD: autoConvert && rate > 0 ? roundCents(val / rate) : line.declaredUSD,
        };
      })
    );
  };

  const updateLineNotes = (idx: number, value: string) => {
    setDraftLines((prev) =>
      prev.map((line, i) => (i === idx ? { ...line, notes: value } : line))
    );
  };

  const matchExactLine = (idx: number) => {
    setDraftLines((prev) =>
      prev.map((line, i) =>
        i === idx
          ? { ...line, declaredUSD: line.expectedUSD, declaredBs: line.expectedBs }
          : line
      )
    );
  };

  const matchAllExact = () => {
    setDraftLines((prev) =>
      prev.map((line) => ({
        ...line,
        declaredUSD: line.expectedUSD,
        declaredBs: line.expectedBs,
      }))
    );
  };

  const handleSaveReconciliation = async (markReconciled: boolean) => {
    if (!selectedSession) return;
    setIsSaving(true);
    setBannerMsg(null);
    try {
      const updated = await StorageService.reconcileOdooSession(selectedSession.id, {
        lines: draftLines.map((l) => ({
          paymentMethodId: l.paymentMethodId,
          paymentMethodName: l.paymentMethodName,
          declaredUSD: l.declaredUSD,
          declaredBs: l.declaredBs,
          notes: l.notes,
        })),
        adminNotes,
        markReconciled,
      });
      onSessionsChange(sessions.map((s) => (s.id === updated.id ? updated : s)));
      setBannerMsg({
        type: 'ok',
        text: markReconciled
          ? `Sesión ${updated.sessionName} conciliada y confirmada correctamente.`
          : `Borrador de conciliación de ${updated.sessionName} guardado.`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar la conciliación.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportSessionCSV = (session: OdooSessionRecord) => {
    const headers = [
      'SESION',
      'EMPRESA',
      'METODO_PAGO',
      'CANT_PAGOS',
      'ESPERADO_ODOO_USD',
      'ESPERADO_ODOO_BS',
      'DECLARADO_USD',
      'DECLARADO_BS',
      'DIFERENCIA_USD',
      'DIFERENCIA_BS',
      'ESTADO',
      'OBSERVACIONES',
    ];
    const rows = liveCalc.lines.map((l) => [
      session.sessionName,
      session.companyName,
      l.paymentMethodName,
      l.paymentCount,
      l.expectedUSD.toFixed(2),
      l.expectedBs.toFixed(2),
      l.declaredUSD.toFixed(2),
      l.declaredBs.toFixed(2),
      l.differenceUSD.toFixed(2),
      l.differenceBs.toFixed(2),
      l.lineStatus.toUpperCase(),
      l.notes || '',
    ]);
    downloadSafeCSV(
      headers,
      rows,
      `Conciliacion_${session.sessionName.replace(/\//g, '_')}_${session.date}.csv`
    );
  };

  const handleDeleteSession = async (session: OdooSessionRecord) => {
    if (!confirm(`¿Eliminar la sesión sincronizada ${session.sessionName}?`)) return;
    try {
      await StorageService.deleteOdooSession(session.id);
      onSessionsChange(sessions.filter((s) => s.id !== session.id));
      if (selectedSessionId === session.id) setSelectedSessionId(null);
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error al eliminar la sesión.',
      });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    const companyIds = cfgCompanyIds
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isInteger(n) && n > 0);

    const payload: OdooConfigUpdate = {
      enabled: cfgEnabled,
      url: cfgUrl.trim(),
      database: cfgDb.trim(),
      username: cfgUser.trim(),
      bsAmountField: cfgBsField.trim() || 'amount_bs',
      companyIds,
      ...(cfgApiKey.trim() ? { apiKey: cfgApiKey.trim() } : {}),
      ...(cfgWebhookSecret.trim() ? { webhookSecret: cfgWebhookSecret.trim() } : {}),
    };

    try {
      const saved = await StorageService.saveOdooConfig(payload);
      setConfig(saved);
      setCfgApiKey('');
      setCfgWebhookSecret('');
      setBannerMsg({ type: 'ok', text: 'Configuración de conexión Odoo guardada correctamente.' });
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar la configuración de Odoo.',
      });
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await StorageService.testOdooConnection({
        url: cfgUrl.trim(),
        database: cfgDb.trim(),
        username: cfgUser.trim(),
        ...(cfgApiKey.trim() ? { apiKey: cfgApiKey.trim() } : {}),
      });
      setTestResult(res);
      if (res.detectedBsFields.length > 0 && !cfgBsField) {
        setCfgBsField(res.detectedBsFields[0]);
      }
    } catch (err) {
      setTestResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Error al conectar con Odoo.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/integrations/odoo/webhook`
      : 'https://tu-servidor/api/integrations/odoo/webhook';

  const pendingCount = sessions.filter((s) => s.reconciliationStatus === 'pendiente').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-indigo-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
            <PlugZap className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-white tracking-tight">
                Integración Odoo POS — Conciliación por Método de Pago
              </h2>
              {pendingCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {pendingCount} Pendiente(s)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Importa automáticamente los pagos agrupados al cerrar sesión en Odoo (API JSON-RPC o Webhook) y compara cada método contra lo entregado por el cajero.
            </p>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex items-center bg-slate-950/90 p-1 rounded-2xl border border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubTab('sessions')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
              subTab === 'sessions'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Sesiones POS ({sessions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedSessionId(null);
              setSubTab('config');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
              subTab === 'config'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Conexión Odoo & Webhook</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            bannerMsg.type === 'ok'
              ? 'bg-emerald-950/80 border-emerald-700 text-emerald-200'
              : 'bg-rose-950/80 border-rose-700 text-rose-200'
          }`}
        >
          {bannerMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* VIEW A: LINE-BY-LINE RECONCILIATION WORKSPACE */}
      {subTab === 'sessions' && selectedSession && (
        <div className="space-y-5">
          {/* Session Toolbar */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedSessionId(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  title="Volver al listado"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-black text-emerald-300 bg-emerald-950 px-2.5 py-0.5 rounded-lg border border-emerald-700/60">
                      {selectedSession.sessionName}
                    </span>
                    <span className="text-sm font-black text-white">
                      {selectedSession.companyName}
                    </span>
                    <span className="text-xs text-slate-400">
                      ({selectedSession.posConfigName})
                    </span>
                    {selectedSession.reconciliationStatus === 'conciliado' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        ✓ Conciliado
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Pendiente de Conciliar
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Fecha: <strong className="text-slate-200">{formatDate(selectedSession.date)}</strong> • Cajero Odoo:{' '}
                    <strong className="text-slate-200">{selectedSession.cashierName}</strong> • Tasa implícita Odoo:{' '}
                    <strong className="text-emerald-400">
                      Bs. {liveCalc.impliedRate.toLocaleString('es-VE', { minimumFractionDigits: 2 })} / $
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-xl text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoConvert}
                    onChange={(e) => setAutoConvert(e.target.checked)}
                    className="rounded text-emerald-500"
                  />
                  <span>Auto-convertir $ ↔ Bs</span>
                </label>
                <button
                  type="button"
                  onClick={matchAllExact}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 font-bold transition-colors"
                >
                  Igualar Todo a Odoo
                </button>
                <button
                  type="button"
                  onClick={() => handleExportSessionCSV(selectedSession)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-400" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-800">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Esperado Odoo (Sistema)
                </span>
                <div className="text-lg font-black text-white mt-0.5">
                  {formatUSD(liveCalc.totalExpectedUSD)}
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {formatBs(liveCalc.totalExpectedBs)}
                </span>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-indigo-500/30">
                <span className="text-[10px] font-bold uppercase text-indigo-400 block">
                  Declarado / Entregado
                </span>
                <div className="text-lg font-black text-indigo-200 mt-0.5">
                  {formatUSD(liveCalc.totalDeclaredUSD)}
                </div>
                <span className="text-[11px] font-mono text-indigo-300/80">
                  {formatBs(liveCalc.totalDeclaredBs)}
                </span>
              </div>

              <div
                className={`p-3.5 rounded-2xl border ${
                  liveCalc.cuadreEstado === 'perfecto'
                    ? 'bg-emerald-950/40 border-emerald-500/40'
                    : liveCalc.cuadreEstado === 'sobrante'
                    ? 'bg-amber-950/40 border-amber-500/40'
                    : 'bg-rose-950/40 border-rose-500/40'
                }`}
              >
                <span className="text-[10px] font-bold uppercase text-slate-300 block">
                  Diferencia Consolidada
                </span>
                <div
                  className={`text-lg font-black mt-0.5 ${
                    liveCalc.cuadreEstado === 'perfecto'
                      ? 'text-emerald-300'
                      : liveCalc.cuadreEstado === 'sobrante'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                  }`}
                >
                  {liveCalc.totalDifferenceUSD > 0 ? '+' : ''}
                  {formatUSD(liveCalc.totalDifferenceUSD)}
                </div>
                <span className="text-[11px] font-mono text-slate-300">
                  {liveCalc.totalDifferenceBs > 0 ? '+' : ''}
                  {formatBs(liveCalc.totalDifferenceBs)}
                </span>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  Estado por Método
                </span>
                <div className="text-sm font-black text-white mt-1 space-x-2">
                  <span className="text-emerald-400">
                    {liveCalc.lines.filter((l) => l.lineStatus === 'cuadrado').length} OK
                  </span>
                  <span className="text-rose-400">
                    {liveCalc.lines.filter((l) => l.lineStatus === 'faltante').length} Faltante
                  </span>
                  <span className="text-amber-400">
                    {liveCalc.lines.filter((l) => l.lineStatus === 'sobrante').length} Sobrante
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  De {liveCalc.lines.length} métodos en sesión
                </span>
              </div>
            </div>
          </div>

          {/* Line-by-Line Comparison Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 uppercase font-bold tracking-wider text-[10px] border-b border-slate-800">
                    <th className="py-3 px-4">Método de Pago (Odoo)</th>
                    <th className="py-3 px-3 text-right bg-slate-900/60">Esperado ($)</th>
                    <th className="py-3 px-3 text-right bg-slate-900/60">Esperado (Bs)</th>
                    <th className="py-3 px-3 text-right text-indigo-300">Declarado ($)</th>
                    <th className="py-3 px-3 text-right text-indigo-300">Declarado (Bs)</th>
                    <th className="py-3 px-3 text-center">Cuadre Rápido</th>
                    <th className="py-3 px-3 text-right">Diferencia ($)</th>
                    <th className="py-3 px-3 text-right">Diferencia (Bs)</th>
                    <th className="py-3 px-3 text-center">Estado</th>
                    <th className="py-3 px-3">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {liveCalc.lines.map((line, idx) => {
                    const isOk = line.lineStatus === 'cuadrado';
                    const isSurplus = line.lineStatus === 'sobrante';
                    return (
                      <tr
                        key={`${line.paymentMethodId}-${line.paymentMethodName}`}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                          <span>{line.paymentMethodName}</span>
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px]">
                            ({line.paymentCount})
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-200 bg-slate-950/30 whitespace-nowrap">
                          {formatUSD(line.expectedUSD)}
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-300 bg-slate-950/30 whitespace-nowrap">
                          {formatBs(line.expectedBs)}
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={draftLines[idx]?.declaredUSD ?? 0}
                            onChange={(e) => updateLineValue(idx, 'usd', e.target.value)}
                            className="w-28 text-right bg-slate-950 border border-indigo-500/40 rounded-lg px-2 py-1.5 font-mono font-bold text-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            value={draftLines[idx]?.declaredBs ?? 0}
                            onChange={(e) => updateLineValue(idx, 'bs', e.target.value)}
                            className="w-32 text-right bg-slate-950 border border-indigo-500/40 rounded-lg px-2 py-1.5 font-mono font-bold text-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => matchExactLine(idx)}
                            className="px-2 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-800 text-emerald-300 border border-emerald-700/60 text-[10px] font-black transition-colors"
                            title="Copiar monto exacto de Odoo"
                          >
                            = Odoo
                          </button>
                        </td>

                        <td
                          className={`py-3 px-3 text-right font-mono font-black whitespace-nowrap ${
                            isOk
                              ? 'text-emerald-400'
                              : isSurplus
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {line.differenceUSD > 0 ? '+' : ''}
                          {formatUSD(line.differenceUSD)}
                        </td>

                        <td
                          className={`py-3 px-3 text-right font-mono font-bold whitespace-nowrap ${
                            isOk
                              ? 'text-emerald-400/80'
                              : isSurplus
                              ? 'text-amber-300/80'
                              : 'text-rose-400/80'
                          }`}
                        >
                          {line.differenceBs > 0 ? '+' : ''}
                          {formatBs(line.differenceBs)}
                        </td>

                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {isOk ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              ✓ CUADRADO
                            </span>
                          ) : isSurplus ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              ▲ SOBRANTE
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              ▼ FALTANTE
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={draftLines[idx]?.notes || ''}
                            onChange={(e) => updateLineNotes(idx, e.target.value)}
                            placeholder="Obs..."
                            className="w-32 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-950 border-t-2 border-purple-500/40 font-black text-white">
                    <td className="py-3.5 px-4 uppercase">TOTALES DE SESIÓN</td>
                    <td className="py-3.5 px-3 text-right font-mono">
                      {formatUSD(liveCalc.totalExpectedUSD)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono">
                      {formatBs(liveCalc.totalExpectedBs)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-indigo-300">
                      {formatUSD(liveCalc.totalDeclaredUSD)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-indigo-300">
                      {formatBs(liveCalc.totalDeclaredBs)}
                    </td>
                    <td className="py-3.5 px-3" />
                    <td
                      className={`py-3.5 px-3 text-right font-mono ${
                        liveCalc.cuadreEstado === 'perfecto'
                          ? 'text-emerald-400'
                          : liveCalc.cuadreEstado === 'sobrante'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {liveCalc.totalDifferenceUSD > 0 ? '+' : ''}
                      {formatUSD(liveCalc.totalDifferenceUSD)}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-mono ${
                        liveCalc.cuadreEstado === 'perfecto'
                          ? 'text-emerald-400'
                          : liveCalc.cuadreEstado === 'sobrante'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {liveCalc.totalDifferenceBs > 0 ? '+' : ''}
                      {formatBs(liveCalc.totalDifferenceBs)}
                    </td>
                    <td colSpan={2} className="py-3.5 px-3 text-center uppercase text-[11px]">
                      {liveCalc.cuadreEstado === 'perfecto'
                        ? 'CUADRE PERFECTO'
                        : liveCalc.cuadreEstado === 'sobrante'
                        ? 'SOBRANTE NETO'
                        : 'FALTANTE NETO'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Notes & Actions Footer */}
            <div className="p-5 bg-slate-950/70 border-t border-slate-800 flex flex-col md:flex-row items-stretch md:items-end justify-between gap-4">
              <div className="flex-1">
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Observaciones de Auditoría de Sesión:
                </label>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Ej. Faltante de $5 en Pago Móvil SITEF pendiente por verificar referencia bancaria..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveReconciliation(false)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4 text-indigo-400" />
                  <span>Guardar Borrador</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSaveReconciliation(true)}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirmar Conciliación</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW B: ODOO SESSIONS LIST */}
      {subTab === 'sessions' && !selectedSession && (
        <div className="space-y-5">
          {/* Sync & Search Bar */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar sesiones cargadas..."
                  className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500 w-56"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pendiente' | 'conciliado')}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 font-semibold"
              >
                <option value="all">Todos los Estados</option>
                <option value="pendiente">Pendientes</option>
                <option value="conciliado">Conciliadas</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={syncSessionInput}
                onChange={(e) => setSyncSessionInput(e.target.value)}
                placeholder="Sesión específica (ej. POS/09096)..."
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-60 font-mono"
              />
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSyncFromOdoo}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Traer de Odoo POS'}</span>
              </button>
            </div>
          </div>

          {/* Sessions Grid */}
          {filteredSessions.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-2">
              <PlugZap className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">
                No hay sesiones de Odoo POS para mostrar.
              </p>
              <p className="text-xs text-slate-500">
                Configure la conexión de Odoo y pulse &ldquo;Traer de Odoo POS&rdquo; o cierre una sesión con el Webhook activo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSessions.map((session) => {
                const missingMethods = session.lines.filter((l) => l.lineStatus === 'faltante').length;
                return (
                  <div
                    key={session.id}
                    onClick={() => setSelectedSessionId(session.id)}
                    className="bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-3xl p-5 shadow-xl cursor-pointer transition-all flex flex-col justify-between space-y-4 group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700/60">
                          {session.sessionName}
                        </span>
                        {session.reconciliationStatus === 'conciliado' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Conciliado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Pendiente
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-black text-white group-hover:text-emerald-300 transition-colors">
                          {session.companyName}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          {session.posConfigName} • {formatDate(session.date)} • {session.lines.length} métodos
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">
                          Esperado Odoo
                        </span>
                        <span className="font-mono font-black text-white block">
                          {formatUSD(session.totalExpectedUSD)}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatBs(session.totalExpectedBs)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">
                          Diferencia Neta
                        </span>
                        <span
                          className={`font-mono font-black block ${
                            session.cuadreEstado === 'perfecto'
                              ? 'text-emerald-400'
                              : session.cuadreEstado === 'sobrante'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {session.totalDifferenceUSD > 0 ? '+' : ''}
                          {formatUSD(session.totalDifferenceUSD)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {missingMethods > 0
                            ? `${missingMethods} método(s) con faltante`
                            : 'Sin faltantes'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSessionId(session.id);
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-200 hover:text-white border border-emerald-500/40 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Conciliar Métodos</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSession(session);
                        }}
                        className="p-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/60 transition-colors"
                        title="Eliminar sesión"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW C: ODOO API & WEBHOOK CONFIGURATION */}
      {subTab === 'config' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* JSON-RPC Credentials Form */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <Link2 className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  1. Conexión Directa API Odoo (JSON-RPC)
                </h3>
                <p className="text-xs text-slate-400">
                  Permite consultar sesiones y pagos de Odoo usando una API Key sin instalar módulos externos.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">URL de Odoo *</label>
                <input
                  type="url"
                  value={cfgUrl}
                  onChange={(e) => setCfgUrl(e.target.value)}
                  disabled={!isMaster}
                  placeholder="https://erp.pruebas.fvgrupoempresarial.com"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono disabled:opacity-60"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Base de Datos Odoo *</label>
                  <input
                    type="text"
                    value={cfgDb}
                    onChange={(e) => setCfgDb(e.target.value)}
                    disabled={!isMaster}
                    placeholder="Ej. fvgrupo_pruebas"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white disabled:opacity-60"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Usuario / Correo Odoo *</label>
                  <input
                    type="text"
                    value={cfgUser}
                    onChange={(e) => setCfgUser(e.target.value)}
                    disabled={!isMaster}
                    placeholder="usuario@fvgrupoempresarial.com"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white disabled:opacity-60"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    API Key de Odoo {config?.hasApiKey ? '(Guardada ✓)' : '*'}
                  </label>
                  <input
                    type="password"
                    value={cfgApiKey}
                    onChange={(e) => setCfgApiKey(e.target.value)}
                    disabled={!isMaster}
                    placeholder={
                      config?.hasApiKey ? 'Dejar vacío para mantener la actual' : 'Pegar API Key de Odoo...'
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Campo Monto en Bs (pos.payment)
                  </label>
                  <input
                    type="text"
                    value={cfgBsField}
                    onChange={(e) => setCfgBsField(e.target.value)}
                    disabled={!isMaster}
                    placeholder="amount_bs"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-emerald-300 font-mono disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    IDs de Compañía Odoo (cids, separados por coma)
                  </label>
                  <input
                    type="text"
                    value={cfgCompanyIds}
                    onChange={(e) => setCfgCompanyIds(e.target.value)}
                    disabled={!isMaster}
                    placeholder="Ej. 2 (dejar vacío para todas)"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">
                    Secreto del Webhook {config?.hasWebhookSecret ? '(Activo ✓)' : ''}
                  </label>
                  <input
                    type="password"
                    value={cfgWebhookSecret}
                    onChange={(e) => setCfgWebhookSecret(e.target.value)}
                    disabled={!isMaster}
                    placeholder="Cambiar secreto (mín. 8 caracteres)..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono disabled:opacity-60"
                  />
                </div>
              </div>

              {testResult && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    testResult.ok
                      ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                      : 'bg-rose-950/60 border-rose-700 text-rose-200'
                  }`}
                >
                  {testResult.ok ? (
                    <div className="space-y-1">
                      <p className="font-bold">
                        ✓ Conexión exitosa con Odoo {testResult.serverVersion}
                      </p>
                      {testResult.detectedBsFields && testResult.detectedBsFields.length > 0 && (
                        <p className="text-[11px] text-emerald-300">
                          Campos Bs detectados en <code>pos.payment</code>:{' '}
                          <code className="font-bold">
                            {testResult.detectedBsFields.join(', ')}
                          </code>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="font-bold">✕ {testResult.error}</p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={handleTestConnection}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold border border-emerald-500/30 transition-colors disabled:opacity-50"
                >
                  <PlugZap className="w-4 h-4" />
                  <span>{isTesting ? 'Probando...' : 'Probar Conexión'}</span>
                </button>

                {isMaster ? (
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-lg shadow-purple-600/30 transition-all"
                  >
                    <Save className="w-4 h-4" />
                    <span>Guardar Configuración</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-amber-400 font-semibold">
                    Solo el rol Master puede editar credenciales.
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Automatic Webhook Setup Guide */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <Webhook className="w-5 h-5 text-purple-400" />
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">
                  2. Webhook Automático al Cerrar Sesión en Odoo
                </h3>
                <p className="text-xs text-slate-400">
                  Envía la sesión automáticamente a esta plataforma apenas el cajero cierra caja en Odoo.
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div>
                <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                  Endpoint Receptor (POST):
                </span>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-emerald-300 font-mono text-[11px] truncate">
                    {webhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(webhookUrl);
                      setCopiedWebhook(true);
                      setTimeout(() => setCopiedWebhook(false), 2000);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedWebhook ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <p className="font-bold text-purple-300">
                  Pasos en Odoo (Ajustes → Técnico → Automatización → Reglas de Automatización):
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-slate-300">
                  <li>
                    <strong>Modelo:</strong> Sesión de Punto de Venta (<code>pos.session</code>)
                  </li>
                  <li>
                    <strong>Disparador:</strong> Al actualizar — campo <code>state</code> (Estado) cambia a <code>closed</code> (o <code>closing_control</code>).
                  </li>
                  <li>
                    <strong>Acción:</strong> Enviar notificación Webhook (o Ejecutar código Python) a la URL de arriba con el header{' '}
                    <code className="text-amber-300">X-Odoo-Webhook-Secret</code>.
                  </li>
                  <li>
                    <strong>Payload mínimo:</strong>
                    <pre className="mt-1.5 bg-slate-900 p-2.5 rounded-xl border border-slate-800 text-[10px] text-emerald-300 overflow-x-auto">
{`{
  "session_id": record.id
}`}
                    </pre>
                  </li>
                </ol>
                <p className="text-[11px] text-slate-400 pt-1">
                  Al recibir <code>session_id</code>, este servidor consulta automáticamente todos los pagos agrupados por método de pago de esa sesión en Odoo y la deja lista para conciliar aquí.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
