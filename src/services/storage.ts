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
} from '../types';
import {
  INITIAL_NETWORKS,
  INITIAL_STORES,
  INITIAL_CLOSURES,
  INITIAL_EXCHANGE_RATES,
  DEFAULT_APP_SETTINGS,
  INITIAL_ADMINISTRATORS,
} from '../data/initialData';
import { getTodayDateString, calculateClosureMatrix } from '../utils/financial';

const KEYS = {
  NETWORKS: 'fv_grupo_networks_v2',
  STORES: 'fv_grupo_stores_v2',
  CLOSURES: 'fv_grupo_closures_v2',
  EXCHANGE_RATES: 'fv_grupo_exchange_rates_v2',
  SETTINGS: 'fv_grupo_settings_v2',
  ADMINISTRATORS: 'fv_grupo_administrators_v2',
};

// LocalStorage Helper with fallback initializers
function getItem<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`Error reading key ${key} from localStorage:`, err);
    return defaultValue;
  }
}

function setItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Error writing key ${key} to localStorage:`, err);
  }
}

// REST API Helper
async function apiFetch<T>(endpoint: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`/api${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options,
    });
    if (!res.ok) {
      throw new Error(`HTTP Error ${res.status}`);
    }
    return await res.json();
  } catch (err) {
    // Return null on failure so caller falls back gracefully to LocalStorage
    return null;
  }
}

export const StorageService = {
  // --- NETWORKS ---
  async getNetworks(): Promise<Network[]> {
    const apiData = await apiFetch<Network[]>('/networks');
    if (apiData) {
      setItem(KEYS.NETWORKS, apiData);
      return apiData;
    }
    return getItem<Network[]>(KEYS.NETWORKS, INITIAL_NETWORKS);
  },

  async saveNetwork(network: Partial<Network> & { name: string }): Promise<Network[]> {
    const current = await this.getNetworks();
    let updated: Network[];
    
    if (network.id) {
      updated = current.map((n) => (n.id === network.id ? { ...n, ...network } : n));
    } else {
      const newNet: Network = {
        id: `net-${Date.now()}`,
        name: network.name,
        description: network.description || '',
        order: current.length + 1,
        createdAt: new Date().toISOString(),
      };
      updated = [...current, newNet];
    }

    setItem(KEYS.NETWORKS, updated);
    await apiFetch('/networks', { method: 'POST', body: JSON.stringify(updated) });
    return updated;
  },

  async deleteNetwork(networkId: string): Promise<Network[]> {
    const current = await this.getNetworks();
    const updated = current.filter((n) => n.id !== networkId);
    setItem(KEYS.NETWORKS, updated);
    await apiFetch(`/networks/${networkId}`, { method: 'DELETE' });
    return updated;
  },

  // --- STORES ---
  async getStores(): Promise<Store[]> {
    const apiData = await apiFetch<Store[]>('/stores');
    if (apiData) {
      setItem(KEYS.STORES, apiData);
      return apiData;
    }
    return getItem<Store[]>(KEYS.STORES, INITIAL_STORES);
  },

  async saveStore(store: Partial<Store> & { name: string; networkId: string }): Promise<Store[]> {
    const current = await this.getStores();
    let updated: Store[];

    if (store.id) {
      updated = current.map((s) => (s.id === store.id ? { ...s, ...store } : s));
    } else {
      const newStore: Store = {
        id: `st-${Date.now()}`,
        name: store.name,
        networkId: store.networkId,
        address: store.address || '',
        active: store.active !== undefined ? store.active : true,
        createdAt: new Date().toISOString(),
      };
      updated = [...current, newStore];
    }

    setItem(KEYS.STORES, updated);
    await apiFetch('/stores', { method: 'POST', body: JSON.stringify(updated) });
    return updated;
  },

  async deleteStore(storeId: string): Promise<Store[]> {
    const current = await this.getStores();
    const updated = current.filter((s) => s.id !== storeId);
    setItem(KEYS.STORES, updated);
    await apiFetch(`/stores/${storeId}`, { method: 'DELETE' });
    return updated;
  },

  // --- EXCHANGE RATES ---
  async getExchangeRates(): Promise<ExchangeRate[]> {
    const apiData = await apiFetch<ExchangeRate[]>('/exchange-rates');
    if (apiData) {
      setItem(KEYS.EXCHANGE_RATES, apiData);
      return apiData;
    }
    return getItem<ExchangeRate[]>(KEYS.EXCHANGE_RATES, INITIAL_EXCHANGE_RATES);
  },

  async getTodayExchangeRate(): Promise<number> {
    const today = getTodayDateString();
    const rates = await this.getExchangeRates();
    const found = rates.find((r) => r.date === today);
    if (found) return found.rate;
    // Fallback to latest rate or default settings rate
    if (rates.length > 0) {
      const sorted = [...rates].sort((a, b) => b.date.localeCompare(a.date));
      return sorted[0].rate;
    }
    const settings = await this.getSettings();
    return settings.defaultExchangeRate;
  },

  async saveExchangeRate(date: string, rate: number, setBy = 'Administrador'): Promise<ExchangeRate[]> {
    const current = await this.getExchangeRates();
    const existingIndex = current.findIndex((r) => r.date === date);
    let updated: ExchangeRate[];

    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = {
        ...updated[existingIndex],
        rate,
        setBy,
        updatedAt: new Date().toISOString(),
      };
    } else {
      const newRate: ExchangeRate = {
        id: `rate-${Date.now()}`,
        date,
        rate,
        setBy,
        updatedAt: new Date().toISOString(),
      };
      updated = [newRate, ...current];
    }

    setItem(KEYS.EXCHANGE_RATES, updated);
    await apiFetch('/exchange-rates', { method: 'POST', body: JSON.stringify({ date, rate, setBy }) });
    return updated;
  },

  // --- CLOSURES ---
  async getClosures(): Promise<ClosureRecord[]> {
    const apiData = await apiFetch<ClosureRecord[]>('/closures');
    const rawList = apiData || getItem<ClosureRecord[]>(KEYS.CLOSURES, INITIAL_CLOSURES);
    return rawList.map((c) => ({
      ...c,
      matrix: calculateClosureMatrix(c.breakdown, c.exchangeRate),
    }));
  },

  async saveClosure(closure: ClosureRecord): Promise<ClosureRecord[]> {
    const current = await this.getClosures();
    const existingIndex = current.findIndex((c) => c.id === closure.id);
    let updated: ClosureRecord[];

    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = closure;
    } else {
      updated = [closure, ...current];
    }

    setItem(KEYS.CLOSURES, updated);
    await apiFetch('/closures', { method: 'POST', body: JSON.stringify(closure) });
    return updated;
  },

  async confirmClosure(
    id: string,
    confirmedBy: string = 'Administrador',
    adminNotes?: string
  ): Promise<ClosureRecord[]> {
    const current = await this.getClosures();
    const updated = current.map((c) => {
      if (c.id === id) {
        return {
          ...c,
          status: 'confirmado' as const,
          confirmedAt: new Date().toISOString(),
          confirmedBy,
          adminNotes: adminNotes !== undefined ? adminNotes : c.adminNotes,
        };
      }
      return c;
    });

    setItem(KEYS.CLOSURES, updated);
    await apiFetch(`/closures/${id}/confirm`, {
      method: 'PATCH',
      body: JSON.stringify({ confirmedBy, adminNotes }),
    });
    return updated;
  },

  async deleteClosure(id: string): Promise<ClosureRecord[]> {
    const current = await this.getClosures();
    const updated = current.filter((c) => c.id !== id);
    setItem(KEYS.CLOSURES, updated);
    await apiFetch(`/closures/${id}`, { method: 'DELETE' });
    return updated;
  },

  // --- SETTINGS ---
  async getSettings(): Promise<AppSettings> {
    const apiData = await apiFetch<AppSettings>('/settings');
    if (apiData) {
      setItem(KEYS.SETTINGS, apiData);
      return apiData;
    }
    return getItem<AppSettings>(KEYS.SETTINGS, DEFAULT_APP_SETTINGS);
  },

  async saveSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    setItem(KEYS.SETTINGS, updated);
    await apiFetch('/settings', { method: 'POST', body: JSON.stringify(updated) });
    return updated;
  },

  // --- ADMINISTRATORS ---
  async getAdministrators(): Promise<AdminUser[]> {
    const apiData = await apiFetch<AdminUser[]>('/administrators');
    if (apiData) {
      setItem(KEYS.ADMINISTRATORS, apiData);
      return apiData;
    }
    return getItem<AdminUser[]>(KEYS.ADMINISTRATORS, INITIAL_ADMINISTRATORS);
  },

  async saveAdministrator(admin: Partial<AdminUser> & { fullName: string; pin: string }): Promise<AdminUser[]> {
    const current = await this.getAdministrators();
    let updated: AdminUser[];
    if (admin.id) {
      updated = current.map((a) => (a.id === admin.id ? { ...a, ...admin } as AdminUser : a));
    } else {
      const newAdmin: AdminUser = {
        id: `adm-${Date.now()}`,
        fullName: admin.fullName,
        pin: admin.pin,
        role: admin.role || 'admin',
        roleDescription: admin.roleDescription || 'Administrador Autorizado',
        active: admin.active !== undefined ? admin.active : true,
        createdAt: new Date().toISOString(),
      };
      updated = [...current, newAdmin];
    }
    setItem(KEYS.ADMINISTRATORS, updated);
    await apiFetch('/administrators', { method: 'POST', body: JSON.stringify(updated) });
    return updated;
  },

  async deleteAdministrator(id: string): Promise<AdminUser[]> {
    const current = await this.getAdministrators();
    const updated = current.filter((a) => a.id !== id);
    setItem(KEYS.ADMINISTRATORS, updated);
    await apiFetch(`/administrators/${id}`, { method: 'DELETE' });
    return updated;
  },

  async resetToDefaults(): Promise<void> {
    setItem(KEYS.NETWORKS, INITIAL_NETWORKS);
    setItem(KEYS.STORES, INITIAL_STORES);
    setItem(KEYS.CLOSURES, INITIAL_CLOSURES);
    setItem(KEYS.EXCHANGE_RATES, INITIAL_EXCHANGE_RATES);
    setItem(KEYS.SETTINGS, DEFAULT_APP_SETTINGS);
    setItem(KEYS.ADMINISTRATORS, INITIAL_ADMINISTRATORS);
    await apiFetch('/reset', { method: 'POST' });
  },
};
