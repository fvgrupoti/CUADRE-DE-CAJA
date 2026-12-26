/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UserRole, AuthUser } from '../types';
import {
  Building2,
  Lock,
  UserCheck,
  TrendingUp,
  FileSpreadsheet,
  BarChart3,
  DollarSign,
  Settings,
  Crown,
  ShieldCheck,
  LogOut,
  PlugZap,
} from 'lucide-react';

export type AdminTabKey = 'dashboard' | 'odoo' | 'users' | 'reports' | 'exchange' | 'companies' | 'settings';

interface HeaderProps {
  role: UserRole;
  currentUser: AuthUser | null;
  onRoleChange: (newRole: UserRole) => void;
  onLogout: () => void;
  activeAdminTab: AdminTabKey;
  onAdminTabChange: (tab: AdminTabKey) => void;
  todayRate: number;
  pendingCount: number;
  pendingOdooCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  role,
  currentUser,
  onRoleChange,
  onLogout,
  activeAdminTab,
  onAdminTabChange,
  todayRate,
  pendingCount,
  pendingOdooCount = 0,
}) => {
  return (
    <header className="bg-slate-900/90 backdrop-blur-md text-white shadow-2xl border-b border-slate-800/80 sticky top-0 z-40">
      {/* Top Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo & Brand Bento Tile */}
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 via-indigo-600 to-pink-500 flex items-center justify-center text-white shadow-xl shadow-purple-500/25 font-black text-xl tracking-wider ring-1 ring-white/20 hover:scale-105 transition-transform">
              FV
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-black tracking-tight text-slate-100 font-sans">
                  FV GRUPO
                </h1>
                <span className="px-2.5 py-0.5 text-[11px] font-extrabold rounded-full bg-purple-950/80 text-purple-300 border border-purple-500/40 shadow-sm">
                  Control de Caja
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Sistema Multi-empresa, Multi-sucursal y Multi-divisa
              </p>
            </div>
          </div>

          {/* Exchange Rate Widget & Role Selector Bento Row */}
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-3 w-full md:w-auto">
            
            {/* Daily Exchange Rate Bento Badge */}
            <div className="flex items-center gap-2.5 bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-2xl text-xs shadow-inner">
              <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-slate-400 font-medium block text-[10px] uppercase tracking-wider">Tasa del Día</span>
                <span className="text-emerald-400 font-black text-xs">
                  Bs. {todayRate.toLocaleString('es-VE', { minimumFractionDigits: 2 })} / $
                </span>
              </div>
            </div>

            {/* Role Switcher Bento Container */}
            <div className="flex items-center bg-slate-950/90 p-1 rounded-2xl border border-slate-800/90 shadow-inner">
              <button
                type="button"
                onClick={() => onRoleChange('cajero')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  role === 'cajero'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Cajero</span>
              </button>

              <button
                type="button"
                onClick={() => onRoleChange('admin')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  role === 'admin'
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-lg shadow-purple-600/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Lock className="w-3.5 h-3.5 text-purple-400" />
                <span>Admin</span>
                {pendingCount > 0 && (
                  <span className="ml-0.5 bg-amber-400 text-slate-950 font-black text-[10px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center animate-pulse">
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onRoleChange('master')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  role === 'master'
                    ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-purple-600 text-white shadow-lg shadow-amber-500/25 ring-1 ring-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span>Master</span>
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Admin / Master Navigation Subbar - Bento Segmented Style */}
      {(role === 'admin' || role === 'master') && (
        <div className="bg-slate-950/90 border-t border-slate-800/80 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 overflow-x-auto py-2.5 text-xs scrollbar-none">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => onAdminTabChange('dashboard')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'dashboard'
                    ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 text-purple-400" />
                <span>Cuadre de Cierres</span>
                {pendingCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full font-black">
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => onAdminTabChange('odoo')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'odoo'
                    ? 'bg-emerald-600/25 text-emerald-200 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <PlugZap className="w-4 h-4 text-emerald-400" />
                <span>Conciliación Odoo POS</span>
                {pendingOdooCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full font-black">
                    {pendingOdooCount}
                  </span>
                )}
              </button>

              {role === 'master' && (
                <button
                  onClick={() => onAdminTabChange('users')}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                    activeAdminTab === 'users'
                      ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>Gestión de Usuarios</span>
                </button>
              )}

              <button
                onClick={() => onAdminTabChange('reports')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'reports'
                    ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <span>Reportes & Analítica</span>
              </button>

              <button
                onClick={() => onAdminTabChange('exchange')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'exchange'
                    ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>Tasa Cambiaria</span>
              </button>

              <button
                onClick={() => onAdminTabChange('companies')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'companies'
                    ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Building2 className="w-4 h-4 text-pink-400" />
                <span>Redes y Empresas</span>
              </button>

              <button
                onClick={() => onAdminTabChange('settings')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all whitespace-nowrap ${
                  activeAdminTab === 'settings'
                    ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <Settings className="w-4 h-4 text-slate-400" />
                <span>Configuración</span>
              </button>
            </div>

            {/* Role indicator badge & Logout */}
            <div className="shrink-0 pl-2 flex items-center gap-2">
              {role === 'master' ? (
                <div className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/40 px-3 py-1 rounded-xl text-amber-300 font-extrabold text-[11px] shadow-sm">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>{currentUser?.fullName || 'Nivel 1: Master'}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-purple-500/15 border border-purple-500/40 px-3 py-1 rounded-xl text-purple-300 font-extrabold text-[11px] shadow-sm">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                  <span>{currentUser?.fullName || 'Nivel 2: Administrador'}</span>
                </div>
              )}
              {currentUser && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-950/70 hover:bg-rose-900 text-rose-300 border border-rose-800/60 text-[11px] font-bold transition-colors"
                  title="Cerrar sesión administrativa"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
