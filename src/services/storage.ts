/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Network,
  Store,
  ClosureRecord,
  ExchangeRate,
  AppSettings,
  AdminUser,
  AuthUser,
  PaymentBreakdown,
  OdooConfig,
  OdooConfigUpdate,
  OdooSessionRecord,
  OdooPaymentLine,
} from '../types';
import { getTodayDateString } from '../utils/financial';

// Strict REST API Helper (no silent fallback to localStorage; propagates real errors)
async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${endpoint}`, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const message = data?.error || `Error de servidor (HTTP ${res.status})`;
    throw new Error(message);
  }

  return data as T;
}

export const StorageService = {
  // --- AUTH ---
  async getCurrentUser(): Promise<AuthUser | null> {
    const res = await apiFetch<{ user: AuthUser | null }>('/auth/me');
    return res.user;
  },

  async getLoginUsers(role: 'admin' | 'master' = 'admin'): Promise<AuthUser[]> {
    return apiFetch<AuthUser[]>(`/auth/users?role=${encodeURIComponent(role)}`);
  },

  async login(userId: string, pin: string, requiredRole: 'admin' | 'master'): Promise<AuthUser> {
    const res = await apiFetch<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ userId, pin, requiredRole }),
    });
    return res.user;
  },

  async verifyAdminPin(userId: string, pin: string): Promise<AuthUser> {
    const res = await apiFetch<{ user: AuthUser }>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ userId, pin }),
    });
    return res.user;
  },

  async logout(): Promise<void> {
    await apiFetch('/auth/logout', { method: 'POST' });
  },

  // --- NETWORKS ---
  async getNetworks(): Promise<Network[]> {
    return apiFetch<Network[]>('/networks');
  },

  async saveNetwork(network: Partial<Network> & { name: string }): Promise<Network[]> {
    return apiFetch<Network[]>('/networks', {
      method: 'POST',
      body: JSON.stringify(network),
    });
  },

  async deleteNetwork(networkId: string): Promise<Network[]> {
    return apiFetch<Network[]>(`/networks/${encodeURIComponent(networkId)}`, {
      method: 'DELETE',
    });
  },

  // --- STORES ---
  async getStores(): Promise<Store[]> {
    return apiFetch<Store[]>('/stores');
  },

  async saveStore(store: Partial<Store> & { name: string; networkId: string }): Promise<Store[]> {
    return apiFetch<Store[]>('/stores', {
      method: 'POST',
      body: JSON.stringify(store),
    });
  },

  async deleteStore(storeId: string): Promise<Store[]> {
    return apiFetch<Store[]>(`/stores/${encodeURIComponent(storeId)}`, {
      method: 'DELETE',
    });
  },

  // --- EXCHANGE RATES ---
  async getExchangeRates(): Promise<ExchangeRate[]> {
    return apiFetch<ExchangeRate[]>('/exchange-rates');
  },

  async getTodayExchangeRate(): Promise<number> {
    const today = getTodayDateString();
    const rates = await this.getExchangeRates();
    const found = rates.find((r) => r.date === today);
    if (found) return found.rate;
    if (rates.length > 0) {
      const sorted = [...rates].sort((a, b) => b.date.localeCompare(a.date));
      return sorted[0].rate;
    }
    const settings = await this.getSettings();
    return settings.defaultExchangeRate;
  },

  async saveExchangeRate(
    date: string,
    rate: number,
    setBy?: string
  ): Promise<ExchangeRate[]> {
    return apiFetch<ExchangeRate[]>('/exchange-rates', {
      method: 'POST',
      body: JSON.stringify({ date, rate, setBy }),
    });
  },

  // --- CLOSURES ---
  async getClosures(): Promise<ClosureRecord[]> {
    return apiFetch<ClosureRecord[]>('/closures');
  },

  async createClosure(closure: {
    receiptCode?: string;
    date: string;
    storeId: string;
    registerNumber: string;
    cashierName: string;
    shift: ClosureRecord['shift'];
    breakdown: PaymentBreakdown;
    notes?: string;
  }): Promise<ClosureRecord> {
    return apiFetch<ClosureRecord>('/closures', {
      method: 'POST',
      body: JSON.stringify(closure),
    });
  },

  async updateClosure(
    id: string,
    payload: {
      breakdown: PaymentBreakdown;
      exchangeRate: number;
      adminNotes?: string;
      reason: string;
      actingAdminId?: string;
    }
  ): Promise<ClosureRecord> {
    return apiFetch<ClosureRecord>(`/closures/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async confirmClosure(
    id: string,
    payload: {
      adminNotes?: string;
      actingAdminId?: string;
      breakdown?: PaymentBreakdown;
      exchangeRate?: number;
      reason?: string;
    }
  ): Promise<ClosureRecord> {
    return apiFetch<ClosureRecord>(`/closures/${encodeURIComponent(id)}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteClosure(id: string): Promise<void> {
    await apiFetch(`/closures/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // --- SETTINGS ---
  async getSettings(): Promise<AppSettings> {
    return apiFetch<AppSettings>('/settings');
  },

  async saveSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
    return apiFetch<AppSettings>('/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  },

  // --- ADMINISTRATORS ---
  async getAdministrators(): Promise<AdminUser[]> {
    return apiFetch<AdminUser[]>('/administrators');
  },

  async saveAdministrator(
    admin: Partial<AdminUser> & { fullName: string }
  ): Promise<AdminUser[]> {
    return apiFetch<AdminUser[]>('/administrators', {
      method: 'POST',
      body: JSON.stringify(admin),
    });
  },

  async deleteAdministrator(id: string): Promise<AdminUser[]> {
    return apiFetch<AdminUser[]>(`/administrators/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  // --- ODOO POS INTEGRATION ---
  async getOdooConfig(): Promise<OdooConfig> {
    return apiFetch<OdooConfig>('/odoo/config');
  },

  async saveOdooConfig(config: OdooConfigUpdate): Promise<OdooConfig> {
    return apiFetch<OdooConfig>('/odoo/config', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  async testOdooConnection(override?: OdooConfigUpdate): Promise<{
    ok: boolean;
    uid: number;
    serverVersion: string;
    detectedBsFields: string[];
  }> {
    return apiFetch('/odoo/test', {
      method: 'POST',
      body: JSON.stringify(override || {}),
    });
  },

  async getOdooSessions(): Promise<OdooSessionRecord[]> {
    return apiFetch<OdooSessionRecord[]>('/odoo/sessions');
  },

  async syncOdooSessions(params?: {
    sessionName?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<{ syncedCount: number; sessions: OdooSessionRecord[] }> {
    return apiFetch('/odoo/sync', {
      method: 'POST',
      body: JSON.stringify(params || {}),
    });
  },

  async reconcileOdooSession(
    id: string,
    payload: {
      lines: Array<Pick<OdooPaymentLine, 'paymentMethodId' | 'paymentMethodName' | 'declaredUSD' | 'declaredBs' | 'notes'>>;
      adminNotes?: string;
      markReconciled?: boolean;
    }
  ): Promise<OdooSessionRecord> {
    return apiFetch<OdooSessionRecord>(`/odoo/sessions/${encodeURIComponent(id)}/reconcile`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteOdooSession(id: string): Promise<void> {
    await apiFetch(`/odoo/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
