/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Network,
  Store,
  ClosureRecord,
  ExchangeRate,
  AppSettings,
  UserRole,
  AdminUser,
} from './types';
import { StorageService } from './services/storage';
import { Header } from './components/Header';
import { CashierForm } from './components/CashierForm';
import { AdminDashboard } from './components/AdminDashboard';
import { ReportsModule } from './components/ReportsModule';
import { ExchangeRateManager } from './components/ExchangeRateManager';
import { CompanyManagement } from './components/CompanyManagement';
import { UserManagerPanel } from './components/UserManagerPanel';
import { AdminPinModal } from './components/AdminPinModal';
import { ExportModal } from './components/ExportModal';
import { KeyRound, Shield, CheckCircle2 } from 'lucide-react';

export default function App() {
  // Application Data States
  const [networks, setNetworks] = useState<Network[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [closures, setClosures] = useState<ClosureRecord[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [administrators, setAdministrators] = useState<AdminUser[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    adminPin: 'admin123',
    defaultExchangeRate: 62.5,
  });
  const [todayRate, setTodayRate] = useState<number>(62.5);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Role & UI Navigation
  const [role, setRole] = useState<UserRole>('cajero');
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [showAdminPinModal, setShowAdminPinModal] = useState<boolean>(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<(() => void) | null>(null);

  const [activeAdminTab, setActiveAdminTab] = useState<
    'dashboard' | 'users' | 'reports' | 'exchange' | 'companies' | 'settings'
  >('dashboard');

  // Print Voucher Modal
  const [printClosure, setPrintClosure] = useState<ClosureRecord | null>(null);

  // Settings tab form state
  const [newPin, setNewPin] = useState('');
  const [pinSuccessMsg, setPinSuccessMsg] = useState('');

  // Initial Data Loader
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [nets, sts, cls, rates, stg, rateToday, admins] = await Promise.all([
        StorageService.getNetworks(),
        StorageService.getStores(),
        StorageService.getClosures(),
        StorageService.getExchangeRates(),
        StorageService.getSettings(),
        StorageService.getTodayExchangeRate(),
        StorageService.getAdministrators(),
      ]);

      setNetworks(nets);
      setStores(sts);
      setClosures(cls);
      setExchangeRates(rates);
      setSettings(stg);
      setTodayRate(rateToday);
      setAdministrators(admins);
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle switching roles with security prompt for Admin or Master
  const handleRoleChange = (newRole: UserRole) => {
    if (newRole === 'master' || newRole === 'admin') {
      if (!isAdminAuthenticated) {
        setPendingAdminAction(() => () => {
          setIsAdminAuthenticated(true);
          setRole(newRole);
        });
        setShowAdminPinModal(true);
      } else {
        setRole(newRole);
      }
    } else {
      setRole('cajero');
    }
  };

  // Cashier Submission
  const handleSubmitClosure = async (closure: ClosureRecord) => {
    const updated = await StorageService.saveClosure(closure);
    setClosures(updated);
  };

  // Admin Confirmation
  const handleConfirmClosure = async (id: string, adminNotes?: string, confirmedBy?: string) => {
    const validConfirmedBy = confirmedBy || 'Administrador Autorizado';
    if (!isAdminAuthenticated) {
      setPendingAdminAction(() => async () => {
        setIsAdminAuthenticated(true);
        const updated = await StorageService.confirmClosure(id, validConfirmedBy, adminNotes);
        setClosures(updated);
      });
      setShowAdminPinModal(true);
      return;
    }
    const updated = await StorageService.confirmClosure(id, validConfirmedBy, adminNotes);
    setClosures(updated);
  };

  // Administrator CRUD Handlers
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

  // Admin Edit Closure
  const handleUpdateClosure = async (updatedClosure: ClosureRecord) => {
    const updated = await StorageService.saveClosure(updatedClosure);
    setClosures(updated);
  };

  // Admin Delete Closure
  const handleDeleteClosure = async (id: string) => {
    const updated = await StorageService.deleteClosure(id);
    setClosures(updated);
  };

  // Exchange Rate Save
  const handleSaveRate = async (date: string, rate: number, setBy = 'Administrador') => {
    const updatedRates = await StorageService.saveExchangeRate(date, rate, setBy);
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

  // Settings Update
  const handleUpdateAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin.trim()) return;
    const updated = await StorageService.saveSettings({ adminPin: newPin.trim() });
    setSettings(updated);
    setNewPin('');
    setPinSuccessMsg('Clave de administrador actualizada correctamente.');
    setTimeout(() => setPinSuccessMsg(''), 4000);
  };

  const pendingCount = closures.filter((c) => c.status === 'pendiente').length;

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
          onRoleChange={handleRoleChange}
          activeAdminTab={activeAdminTab}
          onAdminTabChange={setActiveAdminTab}
          todayRate={todayRate}
          pendingCount={pendingCount}
        />

        {/* MAIN BODY CONTENT */}
        <main className="pb-12">
          
          {/* CAJERO MODE: CAPTURA CIEGA */}
          {role === 'cajero' && (
            <CashierForm
              networks={networks}
              stores={stores}
              closures={closures}
              todayRate={todayRate}
              onSubmitClosure={handleSubmitClosure}
              onUpdateClosure={handleUpdateClosure}
              onConfirmClosure={handleConfirmClosure}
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
                  todayRate={todayRate}
                  adminPin={settings.adminPin}
                  administrators={administrators}
                  onUpdateClosure={handleUpdateClosure}
                  onConfirmClosure={handleConfirmClosure}
                  onDeleteClosure={handleDeleteClosure}
                  onPrintClosure={(c) => setPrintClosure(c)}
                  onAddAdmin={handleAddAdmin}
                  onUpdateAdmin={handleUpdateAdmin}
                  onDeleteAdmin={handleDeleteAdmin}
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
                <div className="space-y-8">
                  {role === 'master' && (
                    <UserManagerPanel
                      userRole={role}
                      administrators={administrators}
                      onAddAdmin={handleAddAdmin}
                      onUpdateAdmin={handleUpdateAdmin}
                      onDeleteAdmin={handleDeleteAdmin}
                    />
                  )}

                  <div className="max-w-2xl mx-auto px-4 pb-8">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                      <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                        <KeyRound className="w-6 h-6 text-purple-400" />
                        <div>
                          <h3 className="text-base font-bold text-white">
                            Cambiar Clave Global de Supervisión por Defecto
                          </h3>
                          <p className="text-xs text-slate-400">
                            Configure el PIN de respaldo global para autorizaciones rápidas.
                          </p>
                        </div>
                      </div>

                      {pinSuccessMsg && (
                        <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 p-3 rounded-xl text-xs font-bold">
                          ✓ {pinSuccessMsg}
                        </div>
                      )}

                      <form onSubmit={handleUpdateAdminPin} className="space-y-4 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-300 mb-1">
                            Nueva Clave Global:
                          </label>
                          <input
                            type="password"
                            value={newPin}
                            onChange={(e) => setNewPin(e.target.value)}
                            placeholder="Ingresa la nueva clave..."
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-lg shadow-purple-600/30 transition-all"
                        >
                          Actualizar Clave Global
                        </button>
                      </form>
                    </div>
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
          <span className="text-[11px] text-slate-500">Arquitectura Multi-empresa, Multi-sucursal y Multi-divisa</span>
        </div>
      </footer>

      {/* Admin Security PIN Modal */}
      <AdminPinModal
        isOpen={showAdminPinModal}
        onClose={() => {
          setShowAdminPinModal(false);
          setPendingAdminAction(null);
        }}
        onSuccess={() => {
          setShowAdminPinModal(false);
          if (pendingAdminAction) {
            pendingAdminAction();
            setPendingAdminAction(null);
          }
        }}
        requiredPin={settings.adminPin}
        administrators={administrators}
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
