/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Network, Store, ClosureRecord, ExchangeRate, AppSettings, AdminUser } from '../types';
import { calculateClosureMatrix, getTodayDateString } from '../utils/financial';

export const INITIAL_ADMINISTRATORS: AdminUser[] = [
  {
    id: 'master-01',
    fullName: 'Director General Master',
    pin: 'master123',
    role: 'master',
    roleDescription: 'SuperAdmin Central (Control Total)',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'admin-01',
    fullName: 'Carlos Eduardo Pérez',
    pin: '1234',
    role: 'admin',
    roleDescription: 'Gerente Financiero',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'admin-02',
    fullName: 'Ana María Silva',
    pin: 'admin123',
    role: 'admin',
    roleDescription: 'Supervisora de Auditoría',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'admin-03',
    fullName: 'Roberto Mendoza',
    pin: '5678',
    role: 'admin',
    roleDescription: 'Administrador de Operaciones',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'caj-01',
    fullName: 'María Rodríguez',
    pin: '0001',
    role: 'cajero',
    roleDescription: 'Cajero Principal - Farmacia 1',
    storeId: 'st-farm-1',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'caj-02',
    fullName: 'Carlos Mendoza',
    pin: '0002',
    role: 'cajero',
    roleDescription: 'Cajero - Repuestos Espiga',
    storeId: 'st-espiga',
    active: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'caj-03',
    fullName: 'Ana Lucía Gómez',
    pin: '0003',
    role: 'cajero',
    roleDescription: 'Cajero Senior - Sede Principal',
    storeId: 'st-principal',
    active: true,
    createdAt: '2026-01-01',
  },
];

export const INITIAL_NETWORKS: Network[] = [
  {
    id: 'net-grupo',
    name: 'GRUPO EMPRESARIAL',
    description: 'Sedes corporativas y operaciones mayoristas',
    color: 'purple',
    order: 1,
    createdAt: '2026-01-01',
  },
  {
    id: 'net-farmacias',
    name: 'RED DE FARMACIAS',
    description: 'Puntos de venta de medicamentos y atención de salud',
    color: 'emerald',
    order: 2,
    createdAt: '2026-01-01',
  },
  {
    id: 'net-repuestos',
    name: 'RED DE REPUESTOS',
    description: 'Comercialización de repuestos automotrices y ferretería',
    color: 'pink',
    order: 3,
    createdAt: '2026-01-01',
  },
];

export const INITIAL_STORES: Store[] = [
  // 1. GRUPO EMPRESARIAL
  { id: 'st-principal', name: 'Principal', networkId: 'net-grupo', active: true, createdAt: '2026-01-01' },
  { id: 'st-mayorista', name: 'Mayorista', networkId: 'net-grupo', active: true, createdAt: '2026-01-01' },

  // 2. RED DE FARMACIAS
  { id: 'st-farm-1', name: 'Farmacia Fv 1', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },
  { id: 'st-farm-2', name: 'Farmacia Fv 2', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },
  { id: 'st-farm-saime', name: 'Farmacia Fv Saime', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },
  { id: 'st-farm-yacambu', name: 'Farmacia Fv Yacambu', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },
  { id: 'st-farm-araure', name: 'Farmacia Fv Araure', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },
  { id: 'st-farm-libertador', name: 'Farmacia Fv Libertador', networkId: 'net-farmacias', active: true, createdAt: '2026-01-01' },

  // 3. RED DE REPUESTOS
  { id: 'st-espiga', name: 'Espiga', networkId: 'net-repuestos', active: true, createdAt: '2026-01-01' },
  { id: 'st-ferreperiquitos', name: 'Ferreperiquitos', networkId: 'net-repuestos', active: true, createdAt: '2026-01-01' },
  { id: 'st-motorcraft', name: 'Motorcraft Sucursal', networkId: 'net-repuestos', active: true, createdAt: '2026-01-01' },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  adminPin: 'admin123',
  defaultExchangeRate: 62.50,
};

export const INITIAL_EXCHANGE_RATES: ExchangeRate[] = [
  {
    id: 'rate-today',
    date: getTodayDateString(),
    rate: 62.50,
    setBy: 'Administrador Central',
    updatedAt: new Date().toISOString(),
  },
];

// Seed initial demonstration closures
const todayStr = getTodayDateString();

// Breakdown 1: Perfectly balanced closure for Farmacia Fv 1
const bd1 = {
  ventaPosBs: 25000,
  efectivoBs: 2500,
  puntoBs: 5000,
  pagoMovilBs: 5000, // Total Bs = 12,500. Restante Venta Bs = 12,500. At 62.5 rate -> 200 $
  casheaUSD: 30,
  zelleUSD: 50,
  paypalUSD: 0,
  binanceUSD: 20,
  deliveryUSD: 0,
  crucesOficinaUSD: 0,
  efectivoUSD: 100, // Total $ = 200 $. Dif Consolidada = 0 $
  dolaresPagadosUSD: 10,  // +10 $
  pagoMovilHechosUSD: 5,  // -5 $
  dolaresEntregarUSD: 3,  // -3 $
  deudaUSD: 2,           // -2 $ -> Total Final USD = 0 + 10 - 5 - 3 - 2 = 0 $
};

// Breakdown 2: Pending closure for Espiga with a small $5 surplus
const bd2 = {
  ventaPosBs: 40000,
  efectivoBs: 5000,
  puntoBs: 10000,
  pagoMovilBs: 10000, // Total Bs = 25,000. Restante Venta Bs = 15,000. At 62.5 rate -> 240 $
  casheaUSD: 0,
  zelleUSD: 100,
  paypalUSD: 0,
  binanceUSD: 45,
  deliveryUSD: 10,
  crucesOficinaUSD: 0,
  efectivoUSD: 90, // Total $ = 245 $. Dif Consolidada = +5 $
  dolaresPagadosUSD: 0,
  pagoMovilHechosUSD: 0,
  dolaresEntregarUSD: 0,
  deudaUSD: 0,
};

// Breakdown 3: Confirmed closure for Principal
const bd3 = {
  ventaPosBs: 100000,
  efectivoBs: 10000,
  puntoBs: 25000,
  pagoMovilBs: 15000, // Total Bs = 50,000. Restante Venta Bs = 50,000. At 62.5 rate -> 800 $
  casheaUSD: 100,
  zelleUSD: 250,
  paypalUSD: 50,
  binanceUSD: 100,
  deliveryUSD: 0,
  crucesOficinaUSD: 0,
  efectivoUSD: 300, // Total $ = 800 $
  dolaresPagadosUSD: 0,
  pagoMovilHechosUSD: 0,
  dolaresEntregarUSD: 0,
  deudaUSD: 0,
};

export const INITIAL_CLOSURES: ClosureRecord[] = [
  {
    id: 'cls-001',
    receiptCode: 'FF1-20260727-101',
    date: todayStr,
    networkId: 'net-farmacias',
    networkName: 'RED DE FARMACIAS',
    storeId: 'st-farm-1',
    storeName: 'Farmacia Fv 1',
    registerNumber: 'Caja 01',
    cashierName: 'María Rodríguez',
    shift: 'mañana',
    exchangeRate: 62.50,
    breakdown: bd1,
    matrix: calculateClosureMatrix(bd1, 62.50),
    notes: 'Cierre turno mañana sin novedades. Billetes de $ en buen estado.',
    status: 'confirmado',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    confirmedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    confirmedBy: 'Ana María Silva',
    confirmedByAdminId: 'admin-02',
    auditLog: [
      {
        id: 'aud-001',
        adminId: 'admin-02',
        adminName: 'Ana María Silva',
        timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
        reason: 'Verificación inicial de lote Zelle y conciliación de caja.',
        details: 'Validación de 1 lote Zelle ($50.00) y billetes de divisas físicas ($100.00).'
      }
    ]
  },
  {
    id: 'cls-002',
    receiptCode: 'ESP-20260727-202',
    date: todayStr,
    networkId: 'net-repuestos',
    networkName: 'RED DE REPUESTOS',
    storeId: 'st-espiga',
    storeName: 'Espiga',
    registerNumber: 'Caja 02',
    cashierName: 'Carlos Mendoza',
    shift: 'mañana',
    exchangeRate: 62.50,
    breakdown: bd2,
    matrix: calculateClosureMatrix(bd2, 62.50),
    notes: 'Inclusión de voucher Cashea pendiente por conciliación.',
    status: 'pendiente',
    createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    auditLog: []
  },
  {
    id: 'cls-003',
    receiptCode: 'PRN-20260727-303',
    date: todayStr,
    networkId: 'net-grupo',
    networkName: 'GRUPO EMPRESARIAL',
    storeId: 'st-principal',
    storeName: 'Principal',
    registerNumber: 'Caja Principal',
    cashierName: 'Ana Lucía Gómez',
    shift: 'completo',
    exchangeRate: 62.50,
    breakdown: bd3,
    matrix: calculateClosureMatrix(bd3, 62.50),
    notes: 'Cuadre perfecto de caja principal.',
    status: 'confirmado',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    confirmedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    confirmedBy: 'Carlos Eduardo Pérez',
    confirmedByAdminId: 'admin-01',
    auditLog: [
      {
        id: 'aud-002',
        adminId: 'admin-01',
        adminName: 'Carlos Eduardo Pérez',
        timestamp: new Date(Date.now() - 3600000 * 3.5).toISOString(),
        reason: 'Ajuste inicial en monto Zelle por corrección de centavos.',
        details: 'Zelle ajustado de $245.00 a $250.00 por comisión de transferencia devuelta.'
      },
      {
        id: 'aud-003',
        adminId: 'admin-01',
        adminName: 'Carlos Eduardo Pérez',
        timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
        reason: 'Consolidación final del cierre de caja principal.',
        details: 'Validación de cuadre perfecto en divisas y bolívares.'
      }
    ]
  },
];
