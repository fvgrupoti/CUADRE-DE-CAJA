/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AuthUser } from '../types';
import { StorageService } from '../services/storage';
import { Lock, KeyRound, AlertCircle, X, ShieldCheck, UserCheck } from 'lucide-react';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser, reason?: string) => void;
  mode?: 'login' | 'verify';
  requiredRole?: 'admin' | 'master';
  title?: string;
  description?: string;
  requireReason?: boolean;
  reasonPlaceholder?: string;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  mode = 'login',
  requiredRole = 'admin',
  title = 'Autenticación Administrativa Requerida',
  description = 'Selecciona tu usuario e ingresa tu clave personal de autorización.',
  requireReason = false,
  reasonPlaceholder = 'Ej. Corrección en monto Zelle de $15.00 a $17.74 por reporte bancario.',
}) => {
  const [eligibleUsers, setEligibleUsers] = useState<AuthUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setPin('');
    setReason('');
    setError('');

    StorageService.getLoginUsers(requiredRole)
      .then((users) => {
        if (cancelled) return;
        setEligibleUsers(users);
        setSelectedUserId(users.length > 0 ? users[0].id : '');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar la lista de usuarios.');
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, requiredRole]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUserId) {
      setError('No hay usuarios autorizados disponibles para este nivel de acceso.');
      return;
    }

    if (!pin.trim()) {
      setError('Debe ingresar su clave personal de autorización.');
      return;
    }

    if (requireReason && !reason.trim()) {
      setError('Debe especificar la descripción o motivo del cambio para la bitácora de auditoría.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const authenticatedUser =
        mode === 'login'
          ? await StorageService.login(selectedUserId, pin.trim(), requiredRole)
          : await StorageService.verifyAdminPin(selectedUserId, pin.trim());

      onSuccess(authenticatedUser, reason.trim());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Clave personal de autorización incorrecta.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden p-6 relative text-slate-100">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-400 shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white">{title}</h3>
            <p className="text-xs text-slate-400">{description}</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Admin Selection */}
          <div>
            <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              {requiredRole === 'master' ? 'Usuario Master *' : 'Administrador Ejecutante *'}
            </label>
            <div className="relative">
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  if (error) setError('');
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
                disabled={eligibleUsers.length === 0}
              >
                {eligibleUsers.length === 0 ? (
                  <option value="">Sin usuarios habilitados</option>
                ) : (
                  eligibleUsers.map((adm) => (
                    <option key={adm.id} value={adm.id}>
                      {adm.fullName} {adm.roleDescription ? `(${adm.roleDescription})` : ''}
                    </option>
                  ))
                )}
              </select>
              <UserCheck className="w-4 h-4 text-purple-400 absolute right-3.5 top-3 pointer-events-none" />
            </div>
          </div>

          {/* PIN Input */}
          <div>
            <label className="block font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Clave Personal de Autorización / PIN *
            </label>
            <div className="relative">
              <input
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ingresa tu clave personal..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-base tracking-widest text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500"
                autoFocus
                autoComplete="current-password"
              />
              <KeyRound className="w-5 h-5 text-slate-500 absolute right-3.5 top-2.5" />
            </div>
          </div>

          {/* Reason / Motivo del cambio (Mandatory for edits) */}
          {requireReason && (
            <div>
              <label className="font-semibold uppercase tracking-wider text-purple-300 mb-1.5 flex items-center justify-between">
                <span>Motivo / Descripción del Cambio *</span>
                <span className="text-[10px] text-amber-400 normal-case font-medium">
                  Requerido para bitácora
                </span>
              </label>
              <div className="relative">
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={reasonPlaceholder}
                  className="w-full bg-slate-950 border border-purple-500/60 rounded-xl p-3 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-1.5 text-rose-400 text-xs font-medium bg-rose-950/50 border border-rose-800/60 p-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl font-semibold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || eligibleUsers.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/30 transition-all active:scale-95 disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Validando...' : 'Autenticar Operación'}</span>
            </button>
          </div>
        </form>

        <div className="mt-4 pt-3 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            Validación criptográfica en servidor. Cada autorización queda registrada en bitácora.
          </p>
        </div>
      </div>
    </div>
  );
};
