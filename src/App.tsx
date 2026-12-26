/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Network,
  Store,
  ClosureRecord,
  ExchangeRate,
  AppSettings,
  UserRole,
  AdminUser,
  AuthUser,
  PaymentBreakdown,
  OdooSessionRecord,
} from './types';
import { StorageService } from './services/storage';
import { Header, AdminTabKey } from './components/Header';
import { CashierForm } from './components/CashierForm';
import { AdminDashboard } from './components/AdminDashboard';
import { OdooReconciliationPanel } from './components/OdooReconciliationPanel';
import { ReportsModule } from './components/ReportsModule';
import { ExchangeRateManager } from './components/ExchangeRateManager';
import { CompanyManagement } from './components/CompanyManagement';
import { UserManagerPanel } from './components/UserManagerPanel';
import { AdminPinModal } from './components/AdminPinModal';
import { ExportModal } from './components/ExportModal';
import { Shield, AlertCircle, DollarSign } from 'lucide-react';

export default function App() {
  // Application Data States
  const [networks, setNetworks] = useState<Network[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [closures, setClosures] = useState<ClosureRecord[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [administrators, setAdministrators] = useState<AdminUser[]>([]);
  const [odooSessions, setOdooSessions] = useState<OdooSessionRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    defaultExchangeRate: 62.5,
  });
  const [todayRate, setTodayRate] = useState<number>(62.5);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [globalError, setGlobalError] = useState<string>('');

  // Role & Server-backed Auth Session
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>('cajero');
  const [showAdminPinModal, setShowAdminPinModal] = useState<boolean>(false);
  const [requiredLoginRole, setRequiredLoginRole] = useState<'admin' | 'master'>('admin');

  const [activeAdminTab, setActiveAdminTab] = useState<AdminTabKey>('dashboard');

  // Print Voucher Modal
  const [printClosure, setPrintClosure] = useState<ClosureRecord | null>(null);

  // Settings tab state (default exchange rate)
  const [defaultRateInput, setDefaultRateInput] = useState<string>('62.5');
  const [settingsSuccessMsg, setSettingsSuccessMsg] = useState('');

  // Load all data permitted for current session
  const loadData = useCallback(async () => {
    setIsLoading(true);
    setGlobalError('');
    try {
      const [me, nets, sts, cls, rates, stg, rateToday] = await Promise.all([
        StorageService.getCurrentUser(),
        StorageService.getNetworks(),
        StorageService.getStores(),
        StorageService.getClosures(),
        StorageService.getExchangeRates(),
        StorageService.getSettings(),
        StorageService.getTodayExchangeRate(),
      ]);

      setCurrentUser(me);
      setNetworks(nets);
      setStores(sts);
      setClosures(cls);
      setExchangeRates(rates);
      setSettings(stg);
      setDefaultRateInput(String(stg.defaultExchangeRate));
      setTodayRate(rateToday);

      if (me && (me.role === 'admin' || me.role === 'master')) {
        const [admins, oSessions] = await Promise.all([
          StorageService.getAdministrators(),
          StorageService.getOdooSessions(),
        ]);
        setAdministrators(admins);
        setOdooSessions(oSessions);
      } else {
        setAdministrators([]);
        setOdooSessions([]);
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error
          ? err.message
          : 'Error de conexión con el servidor. Verifique que el backend esté en ejecución.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Refresh closures, Odoo sessions & admin directory after privilege escalation
  const refreshPrivilegedData = async () => {
    const [cls, admins, oSessions] = await Promise.all([
      StorageService.getClosures(),
      StorageService.getAdministrators(),
      StorageService.getOdooSessions(),
    ]);
    setClosures(cls);
    setAdministrators(admins);
    setOdooSessions(oSessions);
  };

  // Strict RBAC role switch
  const handleRoleChange = (newRole: UserRole) => {
    if (newRole === 'cajero') {
      setRole('cajero');
      return;
    }

    if (newRole === 'master') {
      if (currentUser?.role === 'master') {
        setRole('master');
        return;
      }
      setRequiredLoginRole('master');
      setShowAdminPinModal(true);
      return;
    }

    if (newRole === 'admin') {
      if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'master')) {
        setRole('admin');
        if (activeAdminTab === 'users') {
          setActiveAdminTab('dashboard');
        }
        return;
      }
      setRequiredLoginRole('admin');
      setShowAdminPinModal(true);
    }
  };

  const handleLogout = async () => {
    try {
      await StorageService.logout();
    } finally {
      setCurrentUser(null);
      setRole('cajero');
      setAdministrators([]);
      setOdooSessions([]);
      setActiveAdminTab('dashboard');
      const cls = await StorageService.getClosures();
      setClosures(cls);
    }
  };

  // Cashier Submission (server calculates matrix & applies date's exchange rate)
  const handleSubmitClosure = async (payload: {
    receiptCode?: string;
    date: string;
    storeId: string;
    registerNumber: string;
    cashierName: string;
    shift: ClosureRecord['shift'];
    breakdown: PaymentBreakdown;
    notes?: string;
  }): Promise<ClosureRecord> => {
    const created = await StorageService.createClosure(payload);
    setClosures((prev) => [created, ...prev]);
    return created;
  };

  // Admin Edit Closure (server validates, recalculates matrix, appends auditLog)
  const handleUpdateClosure = async (
    id: string,
    payload: {
      breakdown: PaymentBreakdown;
      exchangeRate: number;
      adminNotes?: string;
      reason: string;
      actingAdminId?: string;
    }
  ): Promise<ClosureRecord> => {
    const updated = await StorageService.updateClosure(id, payload);
    setClosures((prev) => prev.map((c) => (c.id === id ? updated : c)));
    return updated;
  };

  // Admin Confirm Closure (atomic confirm, optional inline edit + auditLog)
  const handleConfirmClosure = async (
    id: string,
    payload: {
      adminNotes?: string;
      actingAdminId?: string;
      breakdown?: PaymentBreakdown;
      exchangeRate?: number;
      reason?: string;
    }
  ): Promise<ClosureRecord> => {
    const confirmed = await StorageService.confirmClosure(id, payload);
    setClosures((prev) => prev.map((c) => (c.id === id ? confirmed : c)));
    return confirmed;
  };

  // Admin Delete Closure
  const handleDeleteClosure = async (id: string) => {
    await StorageService.deleteClosure(id);
    setClosures((prev) => prev.filter((c) => c.id !== id));
  };

  // Administrator CRUD Handlers (Master only on server)
  const handleAddAdmin = async (newAdmin: Omit<AdminUser, 'id' | 'createdAt'>) => {
    const updated = await StorageService.saveAdministrator(newAdmin);
    setAdministrators(updated);
  };

  const handleUpdateAdmin = async (updatedAdmin: AdminUser) => {
    const updated = await StorageService.saveAdministrator(updatedAdmin);
    setAdministrators(updated);
  };

  const handleDeleteAdmin = async (id: string) => {
    const updated = await StorageService.deleteAdministrator(id);
    setAdministrators(updated);
  };

  // Exchange Rate Save
  const handleSaveRate = async (date: string, rate: number, setBy?: string) => {
    const updatedRates = await StorageService.saveExchangeRate(
      date,
      rate,
      setBy || currentUser?.fullName
    );
    setExchangeRates(updatedRates);
    const rateToday = await StorageService.getTodayExchangeRate();
    setTodayRate(rateToday);
  };

  // Networks & Stores CRUD
  const handleSaveNetwork = async (net: Partial<Network> & { name: string }) => {
    const updatedNets = await StorageService.saveNetwork(net);
    setNetworks(updatedNets);
  };

  const handleDeleteNetwork = async (id: string) => {
    const updatedNets = await StorageService.deleteNetwork(id);
    setNetworks(updatedNets);
  };

  const handleSaveStore = async (st: Partial<Store> & { name: string; networkId: string }) => {
    const updatedStores = await StorageService.saveStore(st);
    setStores(updatedStores);
  };

  const handleDeleteStore = async (id: string) => {
    const updatedStores = await StorageService.deleteStore(id);
    setStores(updatedStores);
  };

  // Settings Update (Master only)
  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(defaultRateInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const updated = await StorageService.saveSettings({ defaultExchangeRate: parsed });
    setSettings(updated);
    setSettingsSuccessMsg('Configuración global actualizada correctamente.');
    setTimeout(() => setSettingsSuccessMsg(''), 4000);
  };

  const pendingCount = closures.filter((c) => c.status === 'pendiente').length;
  const pendingOdooCount = odooSessions.filter((s) => s.reconciliationStatus === 'pendiente').length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 animate-spin flex items-center justify-center shadow-lg shadow-purple-500/30 mb-4">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <p className="text-sm font-bold text-slate-300 animate-pulse">
          Cargando Sistema FV GRUPO...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-purple-500 selection:text-white flex flex-col justify-between">
      {/* App Header */}
      <div>
        <Header
          role={role}
          currentUser={currentUser}
          onRoleChange={handleRoleChange}
          onLogout={handleLogout}
          activeAdminTab={activeAdminTab}
          onAdminTabChange={setActiveAdminTab}
          todayRate={todayRate}
          pendingCount={pendingCount}
          pendingOdooCount={pendingOdooCount}
        />

        {globalError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="bg-rose-950/90 border border-rose-800 text-rose-200 p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{globalError}</span>
              </div>
              <button
                type="button"
                onClick={loadData}
                className="px-3 py-1 rounded-lg bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold"
              >
                Reintentar
              </button>
            </div>
          </div>
        )}

        {/* MAIN BODY CONTENT */}
        <main className="pb-12">
          {/* CAJERO MODE: CAPTURA CIEGA */}
          {role === 'cajero' && (
            <CashierForm
              networks={networks}
              stores={stores}
              closures={closures}
              exchangeRates={exchangeRates}
              todayRate={todayRate}
              onSubmitClosure={handleSubmitClosure}
              onPrintClosure={(c) => setPrintClosure(c)}
            />
          )}

          {/* ADMIN / MASTER MODE */}
          {(role === 'admin' || role === 'master') && (
            <>
              {activeAdminTab === 'dashboard' && (
                <AdminDashboard
                  userRole={role}
                  networks={networks}
                  stores={stores}
                  closures={closures}
                  administrators={administrators}
                  onUpdateClosure={handleUpdateClosure}
                  onConfirmClosure={handleConfirmClosure}
                  onDeleteClosure={handleDeleteClosure}
                  onPrintClosure={(c) => setPrintClosure(c)}
                  onOpenUsersTab={() => setActiveAdminTab('users')}
                />
              )}

              {activeAdminTab === 'odoo' && (
                <OdooReconciliationPanel
                  userRole={role}
                  sessions={odooSessions}
                  onSessionsChange={setOdooSessions}
                />
              )}

              {role === 'master' && activeAdminTab === 'users' && (
                <UserManagerPanel
                  userRole={role}
                  administrators={administrators}
                  onAddAdmin={handleAddAdmin}
                  onUpdateAdmin={handleUpdateAdmin}
                  onDeleteAdmin={handleDeleteAdmin}
                />
              )}

              {activeAdminTab === 'reports' && (
                <ReportsModule
                  networks={networks}
                  stores={stores}
                  closures={closures}
                />
              )}

              {activeAdminTab === 'exchange' && (
                <ExchangeRateManager
                  exchangeRates={exchangeRates}
                  todayRate={todayRate}
                  defaultAuthor={currentUser?.fullName || 'Administrador Central'}
                  onSaveRate={handleSaveRate}
                />
              )}

              {activeAdminTab === 'companies' && (
                <CompanyManagement
                  networks={networks}
                  stores={stores}
                  onSaveNetwork={handleSaveNetwork}
                  onDeleteNetwork={handleDeleteNetwork}
                  onSaveStore={handleSaveStore}
                  onDeleteStore={handleDeleteStore}
                />
              )}

              {activeAdminTab === 'settings' && (
                <div className="max-w-2xl mx-auto px-4 py-8">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                    <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                      <DollarSign className="w-6 h-6 text-emerald-400" />
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Configuración Global del Sistema
                        </h3>
                        <p className="text-xs text-slate-400">
                          Parámetros de respaldo del servidor. La gestión de credenciales y roles se administra desde la pestaña Gestión de Usuarios (Master).
                        </p>
                      </div>
                    </div>

                    {settingsSuccessMsg && (
                      <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 p-3 rounded-xl text-xs font-bold">
                        ✓ {settingsSuccessMsg}
                      </div>
                    )}

                    <form onSubmit={handleUpdateSettings} className="space-y-4 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-300 mb-1">
                          Tasa Cambiaria de Respaldo por Defecto (Bs / $):
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={defaultRateInput}
                          onChange={(e) => setDefaultRateInput(e.target.value)}
                          disabled={role !== 'master'}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500 disabled:opacity-50"
                          required
                        />
                        {role !== 'master' && (
                          <p className="text-[11px] text-amber-400 mt-1">
                            Solo un usuario con rol Master puede modificar la configuración global.
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={role !== 'master'}
                        className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-lg shadow-purple-600/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Guardar Configuración
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-900 py-4 px-6 text-center text-xs text-slate-600">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>FV GRUPO © {new Date().getFullYear()} — Sistema Financiero de Cuadre de Caja</span>
          <span className="text-[11px] text-slate-500">
            Arquitectura Multi-empresa, Multi-sucursal y Multi-divisa
          </span>
        </div>
      </footer>

      {/* Admin / Master Login Modal (Server-Verified) */}
      <AdminPinModal
        isOpen={showAdminPinModal}
        onClose={() => setShowAdminPinModal(false)}
        mode="login"
        requiredRole={requiredLoginRole}
        title={
          requiredLoginRole === 'master'
            ? 'Autenticación Nivel 1: Master'
            : 'Autenticación Administrativa Requerida'
        }
        description={
          requiredLoginRole === 'master'
            ? 'Seleccione su cuenta Master e ingrese su clave personal.'
            : 'Seleccione su cuenta administrativa e ingrese su clave personal.'
        }
        onSuccess={async (user) => {
          setShowAdminPinModal(false);
          setCurrentUser(user);
          setRole(requiredLoginRole);
          if (requiredLoginRole === 'admin' && activeAdminTab === 'users') {
            setActiveAdminTab('dashboard');
          }
          await refreshPrivilegedData();
        }}
      />

      {/* Export / Voucher Modal */}
      {printClosure && (
        <ExportModal
          closure={printClosure}
          onClose={() => setPrintClosure(null)}
        />
      )}
    </div>
  );
}
