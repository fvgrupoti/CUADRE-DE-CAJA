/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AdminUser, UserRole } from '../types';
import {
  ShieldCheck,
  UserPlus,
  KeyRound,
  Trash2,
  Edit2,
  UserCheck,
  Eye,
  EyeOff,
  UserX,
  Plus,
  AlertCircle,
  Save,
  Crown,
  Shield,
  User,
  Lock,
} from 'lucide-react';

interface UserManagerPanelProps {
  userRole: UserRole;
  administrators: AdminUser[];
  onAddAdmin: (newAdmin: Omit<AdminUser, 'id' | 'createdAt'>) => void;
  onUpdateAdmin: (updatedAdmin: AdminUser) => void;
  onDeleteAdmin: (id: string) => void;
}

export const UserManagerPanel: React.FC<UserManagerPanelProps> = ({
  userRole,
  administrators,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
}) => {
  const [showAddForm, setShowAddForm] = useState<boolean>(true);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'master' | 'admin' | 'cajero'>('all');

  // Form states
  const [fullName, setFullName] = useState('');
  const [pin, setPin] = useState('');
  const [selectedRole, setSelectedRole] = useState<'master' | 'admin' | 'cajero'>('admin');
  const [roleDescription, setRoleDescription] = useState('');
  const [showPinsMap, setShowPinsMap] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isMaster = userRole === 'master';

  const filteredUsers = administrators.filter((user) => {
    if (roleFilter === 'all') return true;
    return (user.role || 'admin') === roleFilter;
  });

  const togglePinVisibility = (id: string) => {
    setShowPinsMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleStartAdd = () => {
    setEditingAdmin(null);
    setFullName('');
    setPin('');
    setSelectedRole('admin');
    setRoleDescription('');
    setFormError('');
    setSuccessMsg('');
    setShowAddForm(true);
  };

  const handleStartEdit = (admin: AdminUser) => {
    if (!isMaster) {
      alert('🔒 Exclusivo de Usuario Master:\nSolo el Rol Master puede modificar datos de usuarios existentes.');
      return;
    }
    setEditingAdmin(admin);
    setFullName(admin.fullName);
    setPin(admin.pin);
    setSelectedRole(admin.role || 'admin');
    setRoleDescription(admin.roleDescription || '');
    setFormError('');
    setSuccessMsg('');
    setShowAddForm(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMaster) {
      alert('🔒 Exclusivo de Usuario Master:\nDebes estar logueado como Usuario Master para registrar o modificar usuarios.');
      return;
    }
    if (!fullName.trim()) {
      setFormError('El nombre completo del usuario es obligatorio.');
      return;
    }
    if (!pin.trim()) {
      setFormError('La clave personalizada de seguridad es obligatoria.');
      return;
    }

    const defaultDesc =
      selectedRole === 'master'
        ? 'SuperAdmin Master (Control Total Global)'
        : selectedRole === 'cajero'
        ? 'Cajero Autorizado'
        : 'Administrador Nivel 2';

    if (editingAdmin) {
      onUpdateAdmin({
        ...editingAdmin,
        fullName: fullName.trim(),
        pin: pin.trim(),
        role: selectedRole,
        roleDescription: roleDescription.trim() || defaultDesc,
      });
      setSuccessMsg(`Usuario "${fullName.trim()}" actualizado correctamente.`);
    } else {
      onAddAdmin({
        fullName: fullName.trim(),
        pin: pin.trim(),
        role: selectedRole,
        roleDescription: roleDescription.trim() || defaultDesc,
        active: true,
      });
      setSuccessMsg(`Nuevo usuario "${fullName.trim()}" (${selectedRole.toUpperCase()}) creado exitosamente.`);
    }

    setEditingAdmin(null);
    setFullName('');
    setPin('');
    setSelectedRole('admin');
    setRoleDescription('');
    setFormError('');

    setTimeout(() => {
      setSuccessMsg('');
    }, 4000);
  };

  const getRoleBadge = (role: 'master' | 'admin' | 'cajero') => {
    switch (role) {
      case 'master':
        return (
          <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <Crown className="w-3 h-3 text-amber-400" />
            👑 MÁSTER (SuperAdmin)
          </span>
        );
      case 'admin':
        return (
          <span className="bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <Shield className="w-3 h-3 text-purple-400" />
            🛡️ ADMINISTRADOR
          </span>
        );
      case 'cajero':
        return (
          <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <User className="w-3 h-3 text-blue-400" />
            👤 CAJERO
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      
      {/* Top Header Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 via-orange-500/20 to-purple-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/10">
              <Crown className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-white">
                  Panel de Control Master — Directorio de Usuarios
                </h2>
                <span className="bg-amber-500/20 text-amber-300 text-[10px] font-black px-2.5 py-0.5 rounded-md border border-amber-500/30">
                  Nivel 1 Central
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Creación y gestión centralizada de usuarios corporativos: Máster, Administradores y Cajeros con clave personal.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isMaster && (
              <div className="bg-rose-950/80 border border-rose-800 text-rose-300 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-rose-400" />
                <span>Modo Lectura (Solo Master puede editar)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Security notice if not master */}
      {!isMaster && (
        <div className="bg-amber-950/60 border border-amber-800/80 rounded-2xl p-4 flex items-start gap-3 text-amber-200 text-xs shadow-lg">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-amber-300 text-sm">Aviso de Seguridad de Permisos</h4>
            <p className="text-amber-200/90 leading-relaxed">
              Actualmente estás activo con el rol <strong className="text-white uppercase font-black">Administrador</strong>. 
              El alta de nuevos usuarios, cambio de roles y reasignación de claves es una facultad <strong className="text-amber-300 underline">exclusiva del Usuario Master</strong>. 
              Para registrar usuarios, selecciona el rol <strong>"Master"</strong> en la barra superior con tu clave de validación.
            </p>
          </div>
        </div>
      )}

      {/* Success Notification */}
      {successMsg && (
        <div className="bg-emerald-950/90 border border-emerald-800 text-emerald-200 p-4 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-xl animate-in fade-in">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* User Creation Form Card */}
      <div className={`bg-slate-900 border rounded-3xl p-6 shadow-2xl transition-all ${isMaster ? 'border-amber-500/40' : 'border-slate-800 opacity-90'}`}>
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              {editingAdmin ? 'Editar Datos de Usuario Corporativo' : 'Alta de Nuevo Usuario (Master / Administrador / Cajero)'}
            </h3>
          </div>
          {editingAdmin && (
            <button
              onClick={handleStartAdd}
              className="text-xs text-amber-400 hover:underline font-semibold"
            >
              + Cancelar edición y crear nuevo
            </button>
          )}
        </div>

        {formError && (
          <div className="mb-4 flex items-center gap-2 p-3 bg-rose-950/80 border border-rose-800 rounded-xl text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Full Name */}
            <div>
              <label className="block font-bold text-slate-300 mb-1.5">
                1. Nombre Completo del Usuario *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Ing. Carlos Pérez / María Rodríguez"
                disabled={!isMaster}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium disabled:opacity-50"
              />
            </div>

            {/* Role Hierarchy */}
            <div>
              <label className="block font-bold text-amber-300 mb-1.5">
                2. Nivel / Rol de Jerarquía *
              </label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as any)}
                disabled={!isMaster}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-extrabold disabled:opacity-50"
              >
                <option value="master">👑 MÁSTER / SuperAdmin (Acceso Total Global)</option>
                <option value="admin">🛡️ ADMINISTRADOR (Revisión y Aprobación Nivel 2)</option>
                <option value="cajero">👤 CAJERO (Carga Ciega de Plantilla Nivel 3)</option>
              </select>
            </div>

            {/* Security PIN Key */}
            <div>
              <label className="block font-bold text-slate-300 mb-1.5">
                3. Clave Personal e Intransferible *
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Ej. master123, 1234, admin123"
                  disabled={!isMaster}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-3.5 pr-9 py-2.5 text-amber-300 font-mono tracking-widest font-bold placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
                />
                <KeyRound className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Position / Description */}
            <div>
              <label className="block font-semibold text-slate-400 mb-1">
                Cargo / Descripción Operativa (Opcional):
              </label>
              <input
                type="text"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Ej. Director de Auditoría Central / Gerente de Tienda"
                disabled={!isMaster}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50"
              />
            </div>

            {/* Submit Action */}
            <div className="flex items-end justify-end gap-3 pt-2">
              {editingAdmin && (
                <button
                  type="button"
                  onClick={handleStartAdd}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800 font-bold transition-colors"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={!isMaster}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-extrabold bg-gradient-to-r from-amber-500 via-orange-600 to-purple-600 hover:from-amber-400 hover:to-purple-500 text-white shadow-xl shadow-amber-500/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Save className="w-4 h-4" />
                <span>{editingAdmin ? 'Guardar Cambios de Usuario' : 'Crear y Registrar Usuario'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Directory List of Registered Users */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
        
        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">
              Directorio Corporativo de Usuarios ({administrators.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3 py-1 rounded-xl transition-all ${
                roleFilter === 'all'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Todos ({administrators.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('master')}
              className={`px-3 py-1 rounded-xl transition-all ${
                roleFilter === 'master'
                  ? 'bg-amber-600 text-white font-black shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Masters ({administrators.filter((a) => a.role === 'master').length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('admin')}
              className={`px-3 py-1 rounded-xl transition-all ${
                roleFilter === 'admin'
                  ? 'bg-purple-600 text-white font-black shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Admins ({administrators.filter((a) => (a.role || 'admin') === 'admin').length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('cajero')}
              className={`px-3 py-1 rounded-xl transition-all ${
                roleFilter === 'cajero'
                  ? 'bg-blue-600 text-white font-black shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cajeros ({administrators.filter((a) => a.role === 'cajero').length})
            </button>
          </div>
        </div>

        {/* Users list cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredUsers.length === 0 ? (
            <div className="col-span-full text-center py-12 text-slate-500 text-xs bg-slate-950/50 rounded-2xl border border-slate-800">
              No existen usuarios registrados bajo el filtro seleccionado.
            </div>
          ) : (
            filteredUsers.map((user) => {
              const isPinVisible = !!showPinsMap[user.id];
              const userRole = user.role || 'admin';
              return (
                <div
                  key={user.id}
                  className={`bg-slate-950 border rounded-2xl p-4.5 flex flex-col justify-between gap-3 transition-all ${
                    user.active
                      ? userRole === 'master'
                        ? 'border-amber-500/40 hover:border-amber-500/70 shadow-lg shadow-amber-500/5'
                        : 'border-slate-800 hover:border-purple-500/40'
                      : 'border-rose-900/40 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                        userRole === 'master'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-md'
                          : userRole === 'admin'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                      }`}>
                        {userRole === 'master' ? <Crown className="w-5 h-5 text-amber-400" /> : <UserCheck className="w-5 h-5" />}
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <span>{user.fullName}</span>
                        </h4>
                        <div className="flex items-center gap-2">
                          {getRoleBadge(userRole)}
                          {user.active ? (
                            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/30">
                              Activo
                            </span>
                          ) : (
                            <span className="bg-rose-500/20 text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-500/30">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {user.roleDescription || 'Usuario Registrado'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Password & Actions footer */}
                  <div className="pt-3 border-t border-slate-900 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-[11px] text-slate-500">Clave:</span>
                      <span className="text-amber-300 font-extrabold bg-slate-900 px-2.5 py-0.5 rounded border border-slate-800 text-xs">
                        {isPinVisible ? user.pin : '••••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => togglePinVisibility(user.id)}
                        className="text-slate-500 hover:text-slate-300 p-1"
                        title={isPinVisible ? "Ocultar PIN" : "Mostrar PIN"}
                      >
                        {isPinVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (!isMaster) {
                            alert('🔒 Exclusivo de Usuario Master:\nSolo el Master puede activar/desactivar usuarios.');
                            return;
                          }
                          onUpdateAdmin({ ...user, active: !user.active });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          user.active
                            ? 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-amber-950/60 hover:text-amber-300'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {user.active ? 'Desactivar' : 'Activar'}
                      </button>

                      <button
                        onClick={() => handleStartEdit(user)}
                        className="p-1.5 rounded-lg bg-purple-600/20 text-purple-300 border border-purple-500/30 hover:bg-purple-600/40 transition-colors"
                        title="Editar Usuario"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          if (!isMaster) {
                            alert('🔒 Exclusivo de Usuario Master:\nSolo el Master puede eliminar usuarios.');
                            return;
                          }
                          if (confirm(`¿Está seguro de eliminar al usuario "${user.fullName}"?`)) {
                            onDeleteAdmin(user.id);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-rose-950/60 text-rose-300 border border-rose-800/60 hover:bg-rose-900 transition-colors"
                        title="Eliminar Usuario"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
