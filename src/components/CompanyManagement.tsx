/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Network, Store } from '../types';
import {
  Building2,
  Store as StoreIcon,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Save,
  Layers,
  X,
} from 'lucide-react';

interface CompanyManagementProps {
  networks: Network[];
  stores: Store[];
  onSaveNetwork: (net: Partial<Network> & { name: string }) => Promise<void>;
  onDeleteNetwork: (id: string) => Promise<void>;
  onSaveStore: (store: Partial<Store> & { name: string; networkId: string }) => Promise<void>;
  onDeleteStore: (id: string) => Promise<void>;
}

export const CompanyManagement: React.FC<CompanyManagementProps> = ({
  networks,
  stores,
  onSaveNetwork,
  onDeleteNetwork,
  onSaveStore,
  onDeleteStore,
}) => {
  const [activeTab, setActiveTab] = useState<'stores' | 'networks'>('stores');

  // Network Form State
  const [networkModalOpen, setNetworkModalOpen] = useState(false);
  const [editingNetwork, setEditingNetwork] = useState<Network | null>(null);
  const [netName, setNetName] = useState('');
  const [netDesc, setNetDesc] = useState('');

  // Store Form State
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [storeName, setStoreName] = useState('');
  const [storeNetworkId, setStoreNetworkId] = useState(networks[0]?.id || '');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeActive, setStoreActive] = useState(true);

  const [errorMsg, setErrorMsg] = useState('');

  // Network Handlers
  const handleOpenNetworkModal = (net?: Network) => {
    setErrorMsg('');
    if (net) {
      setEditingNetwork(net);
      setNetName(net.name);
      setNetDesc(net.description || '');
    } else {
      setEditingNetwork(null);
      setNetName('');
      setNetDesc('');
    }
    setNetworkModalOpen(true);
  };

  const handleSaveNetworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!netName.trim()) {
      setErrorMsg('El nombre de la Red es requerido.');
      return;
    }
    await onSaveNetwork({
      id: editingNetwork?.id,
      name: netName.trim(),
      description: netDesc.trim(),
    });
    setNetworkModalOpen(false);
  };

  // Store Handlers
  const handleOpenStoreModal = (st?: Store) => {
    setErrorMsg('');
    if (st) {
      setEditingStore(st);
      setStoreName(st.name);
      setStoreNetworkId(st.networkId);
      setStoreAddress(st.address || '');
      setStoreActive(st.active);
    } else {
      setEditingStore(null);
      setStoreName('');
      setStoreNetworkId(networks[0]?.id || '');
      setStoreAddress('');
      setStoreActive(true);
    }
    setStoreModalOpen(true);
  };

  const handleSaveStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) {
      setErrorMsg('El nombre de la Empresa/Tienda es requerido.');
      return;
    }
    if (!storeNetworkId) {
      setErrorMsg('Debe seleccionar una Red para la Empresa.');
      return;
    }
    await onSaveStore({
      id: editingStore?.id,
      name: storeName.trim(),
      networkId: storeNetworkId,
      address: storeAddress.trim(),
      active: storeActive,
    });
    setStoreModalOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      
      {/* Page Header Bento Tile */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-13 h-13 rounded-2xl bg-pink-900/40 border border-pink-500/30 text-pink-400 flex items-center justify-center shrink-0 shadow-lg">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">
              Estructura Organizacional "FV GRUPO"
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              Administre las Redes empresariales y Puntos de Venta (Empresas/Tiendas) activas.
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-slate-950/90 p-1 rounded-2xl border border-slate-800 text-xs font-bold">
          <button
            onClick={() => setActiveTab('stores')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all ${
              activeTab === 'stores'
                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <StoreIcon className="w-4 h-4" />
            <span>Empresas / Sucursales ({stores.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('networks')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold transition-all ${
              activeTab === 'networks'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Redes Principales ({networks.length})</span>
          </button>
        </div>
      </div>

      {/* --- TAB 1: STORES / EMPRESAS --- */}
      {activeTab === 'stores' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
              Listado de Empresas y Puntos de Venta
            </h3>
            <button
              onClick={() => handleOpenStoreModal()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-pink-600/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Nueva Empresa / Tienda</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stores.map((st) => {
              const net = networks.find((n) => n.id === st.networkId);
              return (
                <div
                  key={st.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative flex flex-col justify-between hover:border-slate-700 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-950 text-purple-300 border border-purple-800">
                        {net?.name || 'Sin Red'}
                      </span>
                      {st.active ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/80">
                          <CheckCircle2 className="w-3 h-3" />
                          Activa
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                          <XCircle className="w-3 h-3" />
                          Inactiva
                        </span>
                      )}
                    </div>

                    <h4 className="text-lg font-bold text-white mb-1">{st.name}</h4>
                    {st.address && (
                      <p className="text-xs text-slate-400 mb-3">{st.address}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-end gap-2 text-xs">
                    <button
                      onClick={() => handleOpenStoreModal(st)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-purple-400" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`¿Eliminar la tienda "${st.name}"?`)) {
                          onDeleteStore(st.id);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900 text-rose-300 border border-rose-800/60 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- TAB 2: NETWORKS / REDES --- */}
      {activeTab === 'networks' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
              Redes Principales del Grupo
            </h3>
            <button
              onClick={() => handleOpenNetworkModal()}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Nueva Red</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {networks.map((net) => {
              const linkedStores = stores.filter((s) => s.networkId === net.id);
              return (
                <div
                  key={net.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg relative flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-purple-400 font-bold mb-2">
                      <Layers className="w-4 h-4" />
                      <span>RED ORGANIZACIONAL</span>
                    </div>

                    <h4 className="text-lg font-extrabold text-white mb-2">{net.name}</h4>
                    {net.description && (
                      <p className="text-xs text-slate-400 mb-3">{net.description}</p>
                    )}

                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 text-xs mb-3">
                      <span className="text-slate-500 block font-semibold text-[10px] uppercase">
                        Empresas vinculadas ({linkedStores.length}):
                      </span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {linkedStores.map((s) => (
                          <span
                            key={s.id}
                            className="bg-slate-900 text-slate-300 border border-slate-800 px-2 py-0.5 rounded text-[11px]"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2 text-xs">
                    <button
                      onClick={() => handleOpenNetworkModal(net)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-purple-400" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => {
                        if (linkedStores.length > 0) {
                          alert(`No se puede eliminar la Red "${net.name}" porque posee ${linkedStores.length} empresas asociadas. Reasigne o elimine las empresas primero.`);
                          return;
                        }
                        if (confirm(`¿Eliminar la Red "${net.name}"?`)) {
                          onDeleteNetwork(net.id);
                        }
                      }}
                      className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900 text-rose-300 border border-rose-800/60 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- STORE MODAL --- */}
      {storeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-slate-100 relative shadow-2xl">
            <button
              onClick={() => setStoreModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold mb-4">
              {editingStore ? 'Editar Empresa / Tienda' : 'Agregar Nueva Empresa / Tienda'}
            </h3>

            {errorMsg && (
              <div className="bg-rose-950 border border-rose-800 text-rose-300 p-3 rounded-xl mb-4 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveStoreSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Nombre de la Empresa / Tienda:
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Ej. Farmacia Fv Libertador"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Red Perteneciente:
                </label>
                <select
                  value={storeNetworkId}
                  onChange={(e) => setStoreNetworkId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
                  required
                >
                  {networks.map((net) => (
                    <option key={net.id} value={net.id}>
                      {net.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Dirección / Ubicación (Opcional):
                </label>
                <input
                  type="text"
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Ubicación física de la sucursal"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-pink-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="storeActiveCheck"
                  checked={storeActive}
                  onChange={(e) => setStoreActive(e.target.checked)}
                  className="w-4 h-4 rounded text-pink-600 focus:ring-pink-500 bg-slate-950 border-slate-700"
                />
                <label htmlFor="storeActiveCheck" className="text-slate-300 font-medium">
                  Empresa activa para recepción de cierres de caja
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setStoreModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold shadow-lg shadow-pink-600/30"
                >
                  Guardar Empresa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- NETWORK MODAL --- */}
      {networkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-slate-100 relative shadow-2xl">
            <button
              onClick={() => setNetworkModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold mb-4">
              {editingNetwork ? 'Editar Red Empresarial' : 'Crear Nueva Red Empresarial'}
            </h3>

            {errorMsg && (
              <div className="bg-rose-950 border border-rose-800 text-rose-300 p-3 rounded-xl mb-4 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveNetworkSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Nombre de la Red:
                </label>
                <input
                  type="text"
                  value={netName}
                  onChange={(e) => setNetName(e.target.value)}
                  placeholder="Ej. RED DE SUPERMERCADOS"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Descripción (Opcional):
                </label>
                <textarea
                  rows={2}
                  value={netDesc}
                  onChange={(e) => setNetDesc(e.target.value)}
                  placeholder="Breve descripción de los establecimientos integrados"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2.5 text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setNetworkModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-lg shadow-purple-600/30"
                >
                  Guardar Red
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
