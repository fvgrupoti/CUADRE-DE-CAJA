/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AdminUser } from '../types';
import {
  ShieldCheck,
  UserPlus,
  KeyRound,
  Trash2,
  Edit2,
  X,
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
  RotateCcw,
} from 'lucide-react';

interface AdminManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  administrators: AdminUser[];
  onAddAdmin: (newAdmin: Omit<AdminUser, 'id' | 'createdAt'>) => void;
  onUpdateAdmin: (updatedAdmin: AdminUser) => void;
  onDeleteAdmin: (id: string) => void;
}

export const AdminManagerModal: React.FC<AdminManagerModalProps> = ({
  isOpen,
  onClose,
  administrators,
  onAddAdmin,
  onUpdateAdmin,
  onDeleteAdmin,
}) => {
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminUser | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'master' | 'admin' | 'cajero'>('all');

  // Form states
  const [fullName, setFullName] = useState('');
  const [pin, setPin] = useState('');
  const [selectedRole, setSelectedRole] = useState<'master' | 'admin' | 'cajero'>('admin');
  const [roleDescription, setRoleDescription] = useState('');
  const [showPinsMap, setShowPinsMap] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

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
    setShowAddForm(true);
  };

  const handleStartEdit = (admin: AdminUser) => {
    setEditingAdmin(admin);
    setFullName(admin.fullName);
    setPin(admin.pin);
    setSelectedRole(admin.role || 'admin');
    setRoleDescription(admin.roleDescription || '');
    setFormError('');
    setShowAddForm(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setFormError('El nombre completo es obligatorio.');
      return;
    }
    if (!pin.trim()) {
      setFormError('La clave de autorización (PIN) es obligatoria.');
      return;
    }

    const defaultDesc =
      selectedRole === 'master'
        ? 'SuperAdmin Master (Control Total)'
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
    } else {
      onAddAdmin({
        fullName: fullName.trim(),
        pin: pin.trim(),
        role: selectedRole,
        roleDescription: roleDescription.trim() || defaultDesc,
        active: true,
      });
    }

    setShowAddForm(false);
    setEditingAdmin(null);
    setFullName('');
    setPin('');
    setSelectedRole('admin');
    setRoleDescription('');
    setFormError('');
  };

  const getRoleBadge = (role: 'master' | 'admin' | 'cajero') => {
    switch (role) {
      case 'master':
        return (
          <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <Crown className="w-3 h-3 text-amber-400" />
            Master (SuperAdmin)
          </span>
        );
      case 'admin':
        return (
          <span className="bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <Shield className="w-3 h-3 text-purple-400" />
            Administrador
          </span>
        );
      case 'cajero':
        return (
          <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
            <User className="w-3 h-3 text-blue-400" />
            Cajero
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden relative text-slate-100 my-8">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-amber-950/60 to-purple-950 px-6 py-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/20 to-purple-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-white">
                  Panel de Control Master - Directorio de Usuarios
                </h3>
                <span className="bg-amber-500/20 text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-md border border-amber-500/30">
                  3-Niveles de Seguridad
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Módulo exclusivo del Usuario Master para alta, baja, edición y reseteo de claves corporativas
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          
          {/* Role Category Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/90 p-2 rounded-2xl border border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRoleFilter('all')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  roleFilter === 'all'
                    ? 'bg-purple-600 text-white font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                Todos ({administrators.length})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('master')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  roleFilter === 'master'
                    ? 'bg-amber-600 text-white font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                Masters ({administrators.filter((a) => a.role === 'master').length})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('admin')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  roleFilter === 'admin'
                    ? 'bg-purple-600 text-white font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                Administradores ({administrators.filter((a) => (a.role || 'admin') === 'admin').length})
              </button>
              <button
                type="button"
                onClick={() => setRoleFilter('cajero')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  roleFilter === 'cajero'
                    ? 'bg-blue-600 text-white font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                Cajeros ({administrators.filter((a) => a.role === 'cajero').length})
              </button>
            </div>

            {!showAddForm && (
              <button
                onClick={handleStartAdd}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-purple-600 hover:from-amber-500 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/30 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Nuevo Usuario</span>
              </button>
            )}
          </div>

          {/* Add / Edit Form Panel */}
          {showAddForm && (
            <div className="bg-slate-950/90 border border-amber-500/40 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <UserPlus className="w-4 h-4" />
                  <span>{editingAdmin ? 'Editar Registro de Usuario' : 'Registrar Nuevo Usuario Corporativo'}</span>
                </h4>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancelar
                </button>
              </div>

              {formError && (
                <div className="flex items-center gap-2 p-3 bg-rose-950/50 border border-rose-800/60 rounded-xl text-rose-300 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitForm} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Nombre Completo del Usuario *
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Ing. Carlos Pérez / María Rodríguez"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Nivel de Permisos / Rol *
                    </label>
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value as any)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                    >
                      <option value="master">👑 Master (SuperAdmin - Control Total Global)</option>
                      <option value="admin">🛡️ Administrador (Aprobador y Auditor Nivel 2)</option>
                      <option value="cajero">👤 Cajero (Carga Ciega Nivel 3)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Clave Personal / PIN de Seguridad *
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        placeholder="Ej. 1234, master123 o admin123"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-3.5 pr-9 py-2.5 text-white font-mono tracking-widest placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <KeyRound className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Cargo / Descripción Operativa
                    </label>
                    <input
                      type="text"
                      value={roleDescription}
                      onChange={(e) => setRoleDescription(e.target.value)}
                      placeholder="Ej. Director Financiero / Cajero Turno Mañana"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-5 py-2 rounded-xl font-bold bg-gradient-to-r from-amber-600 to-purple-600 hover:from-amber-500 hover:to-purple-500 text-white shadow-lg shadow-purple-600/30 transition-all"
                  >
                    <Save className="w-4 h-4" />
                    <span>{editingAdmin ? 'Guardar Cambios' : 'Crear Usuario'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* List of Users */}
          <div className="space-y-3">
            {filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs bg-slate-950/40 rounded-2xl border border-slate-800">
                No hay usuarios registrados en la categoría seleccionada.
              </div>
            ) : (
              filteredUsers.map((user) => {
                const isPinVisible = !!showPinsMap[user.id];
                const userRole = user.role || 'admin';
                return (
                  <div
                    key={user.id}
                    className={`bg-slate-950/80 border rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all ${
                      user.active ? 'border-slate-800 hover:border-amber-500/40' : 'border-rose-900/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        userRole === 'master'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : userRole === 'admin'
                          ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                      }`}>
                        {userRole === 'master' ? (
                          <Crown className="w-5 h-5 text-amber-400" />
                        ) : user.active ? (
                          <UserCheck className="w-5 h-5" />
                        ) : (
                          <UserX className="w-5 h-5" />
                        )}
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-white">{user.fullName}</h4>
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
                          {user.roleDescription || 'Usuario Corporativo'}
                        </p>

                        <div className="flex items-center gap-2 pt-1 text-[11px] font-mono text-slate-400">
                          <span>Clave de Acceso:</span>
                          <span className="text-amber-300 font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                            {isPinVisible ? user.pin : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePinVisibility(user.id)}
                            className="text-slate-500 hover:text-slate-300 p-0.5"
                            title={isPinVisible ? "Ocultar PIN" : "Mostrar PIN"}
                          >
                            {isPinVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        onClick={() =>
                          onUpdateAdmin({ ...user, active: !user.active })
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          user.active
                            ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-amber-950/60 hover:text-amber-300 hover:border-amber-800'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-800 hover:bg-emerald-900'
                        }`}
                        title={user.active ? "Desactivar usuario" : "Activar usuario"}
                      >
                        {user.active ? 'Desactivar' : 'Activar'}
                      </button>

                      <button
                        onClick={() => handleStartEdit(user)}
                        className="p-1.5 rounded-lg bg-purple-600/20 text-purple-300 border border-purple-500/30 hover:bg-purple-600/40 transition-colors"
                        title="Editar Usuario"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          if (confirm(`¿Está seguro de eliminar al usuario "${user.fullName}"?`)) {
                            onDeleteAdmin(user.id);
                          }
                        }}
                        className="p-1.5 rounded-lg bg-rose-950/60 text-rose-300 border border-rose-800/60 hover:bg-rose-900 transition-colors"
                        title="Eliminar Usuario"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Permisos otorgados por Directorio Master Central</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            Cerrar Ventana
          </button>
        </div>

      </div>
    </div>
  );
};
