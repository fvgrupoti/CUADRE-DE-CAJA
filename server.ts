import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import type {
  Network,
  Store,
  ExchangeRate,
  ClosureRecord,
  AdminUser,
  AuthUser,
  PaymentBreakdown,
  ClosureAuditEntry,
  UserRole,
} from './src/types';
import { calculateClosureMatrix, getTodayDateString } from './src/utils/financial';
import {
  INITIAL_NETWORKS,
  INITIAL_STORES,
  INITIAL_CLOSURES,
  INITIAL_EXCHANGE_RATES,
  INITIAL_ADMINISTRATORS,
} from './src/data/initialData';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Session signing secret (persisted per-process or provided via env)
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'fv_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// -------------------------------------------------------------
// SECURITY HEADERS & BODY PARSING
// -------------------------------------------------------------
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');
  next();
});
app.use(express.json({ limit: '2mb' }));

// -------------------------------------------------------------
// PASSWORD / PIN HASHING (Node built-in scrypt)
// -------------------------------------------------------------
function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin.trim(), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(pin.trim(), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

// -------------------------------------------------------------
// SIGNED SESSION COOKIE HELPERS
// -------------------------------------------------------------
interface SessionPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

function signSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(data)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (IS_PROD) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

// -------------------------------------------------------------
// SIMPLE IN-MEMORY RATE LIMITER FOR AUTH ENDPOINTS
// -------------------------------------------------------------
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 60 * 1000; // 1 minute
const AUTH_MAX_ATTEMPTS = 15;

function authRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return next();
  }
  entry.count += 1;
  if (entry.count > AUTH_MAX_ATTEMPTS) {
    return res
      .status(429)
      .json({ error: 'Demasiados intentos de autenticación. Espere un minuto e intente nuevamente.' });
  }
  return next();
}

// -------------------------------------------------------------
// ATOMIC & SERIALIZED FILE PERSISTENCE
// -------------------------------------------------------------
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

interface StoredAdminUser extends Omit<AdminUser, 'pin'> {
  pinHash: string;
}

interface StoredSettings {
  defaultExchangeRate: number;
}

interface DB {
  networks: Network[];
  stores: Store[];
  exchangeRates: ExchangeRate[];
  closures: ClosureRecord[];
  settings: StoredSettings;
  administrators: StoredAdminUser[];
}

function buildSeedDB(): DB {
  return {
    networks: INITIAL_NETWORKS,
    stores: INITIAL_STORES,
    exchangeRates: INITIAL_EXCHANGE_RATES,
    closures: INITIAL_CLOSURES,
    settings: { defaultExchangeRate: 62.5 },
    administrators: INITIAL_ADMINISTRATORS.map(({ pin, ...rest }) => ({
      ...rest,
      pinHash: hashPin(pin || 'admin123'),
    })),
  };
}

let dbCache: DB | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function loadDB(): DB {
  if (dbCache) return dbCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DB> & { administrators?: Array<any> };

      // Migrate legacy plaintext PINs to scrypt hashes automatically if present
      let migrated = false;
      const admins: StoredAdminUser[] = (parsed.administrators || []).map((a) => {
        if (a.pin && !a.pinHash) {
          migrated = true;
          const { pin, ...rest } = a;
          return { ...rest, pinHash: hashPin(String(pin)) };
        }
        const { pin: _drop, ...rest } = a;
        return rest as StoredAdminUser;
      });

      const db: DB = {
        networks: Array.isArray(parsed.networks) ? parsed.networks : INITIAL_NETWORKS,
        stores: Array.isArray(parsed.stores) ? parsed.stores : INITIAL_STORES,
        exchangeRates: Array.isArray(parsed.exchangeRates) ? parsed.exchangeRates : INITIAL_EXCHANGE_RATES,
        closures: Array.isArray(parsed.closures) ? parsed.closures : [],
        settings: {
          defaultExchangeRate:
            typeof parsed.settings?.defaultExchangeRate === 'number' &&
            parsed.settings.defaultExchangeRate > 0
              ? parsed.settings.defaultExchangeRate
              : 62.5,
        },
        administrators: admins.length > 0 ? admins : buildSeedDB().administrators,
      };
      dbCache = db;
      if (migrated) {
        persistDBSync(db);
      }
      return db;
    }
  } catch (e) {
    console.error('Failed to load db.json, initializing seed DB:', e);
  }

  const seeded = buildSeedDB();
  dbCache = seeded;
  persistDBSync(seeded);
  return seeded;
}

function persistDBSync(db: DB): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function mutateDB<T>(mutator: (db: DB) => T): Promise<T> {
  const task = writeQueue.then(() => {
    const db = loadDB();
    const result = mutator(db);
    persistDBSync(db);
    return result;
  });
  // Keep queue alive even if a single mutation throws
  writeQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

// -------------------------------------------------------------
// SANITIZERS & VALIDATORS
// -------------------------------------------------------------
function sanitizeAdmin(user: StoredAdminUser): AdminUser {
  const { pinHash: _omit, ...publicUser } = user;
  return publicUser;
}

function toAuthUser(user: StoredAdminUser): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    roleDescription: user.roleDescription,
    storeId: user.storeId,
  };
}

function isNonNegativeFinite(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

const BREAKDOWN_FIELDS: Array<keyof PaymentBreakdown> = [
  'ventaPosBs',
  'efectivoBs',
  'puntoBs',
  'pagoMovilBs',
  'casheaUSD',
  'zelleUSD',
  'paypalUSD',
  'binanceUSD',
  'deliveryUSD',
  'crucesOficinaUSD',
  'efectivoUSD',
  'dolaresPagadosUSD',
  'pagoMovilHechosUSD',
  'dolaresEntregarUSD',
  'deudaUSD',
];

function validateBreakdown(raw: unknown): PaymentBreakdown | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const clean = {} as PaymentBreakdown;
  for (const field of BREAKDOWN_FIELDS) {
    const val = obj[field] ?? 0;
    const num = typeof val === 'number' ? val : Number(val);
    if (!isNonNegativeFinite(num)) return null;
    clean[field] = num;
  }
  return clean;
}

function isValidDateString(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function getRateForDate(db: DB, dateStr: string): number {
  const exact = db.exchangeRates.find((r) => r.date === dateStr);
  if (exact && exact.rate > 0) return exact.rate;
  const prior = db.exchangeRates
    .filter((r) => r.date <= dateStr && r.rate > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (prior.length > 0) return prior[0].rate;
  const latest = [...db.exchangeRates]
    .filter((r) => r.rate > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (latest.length > 0) return latest[0].rate;
  return db.settings.defaultExchangeRate || 62.5;
}

function formatBreakdownDiff(
  oldB: PaymentBreakdown,
  newB: PaymentBreakdown,
  oldRate: number,
  newRate: number
): string {
  const diffs: string[] = [];
  if (oldRate !== newRate) {
    diffs.push(`Tasa Cambiaria: Bs.${oldRate.toFixed(2)} -> Bs.${newRate.toFixed(2)}`);
  }
  const labels: Record<keyof PaymentBreakdown, string> = {
    ventaPosBs: 'Venta POS Bs',
    efectivoBs: 'Efectivo Bs',
    puntoBs: 'Punto Bs',
    pagoMovilBs: 'Pago Móvil Bs',
    casheaUSD: 'Cashea $',
    zelleUSD: 'Zelle $',
    paypalUSD: 'PayPal $',
    binanceUSD: 'Binance $',
    deliveryUSD: 'Delivery $',
    crucesOficinaUSD: 'Cruces Oficina $',
    efectivoUSD: 'Efectivo $',
    dolaresPagadosUSD: 'Dólares Pagados $',
    pagoMovilHechosUSD: 'Pago Móvil Hechos $',
    dolaresEntregarUSD: 'Dólares Entregar $',
    deudaUSD: 'Deuda $',
  };
  for (const key of BREAKDOWN_FIELDS) {
    if (oldB[key] !== newB[key]) {
      const unit = key.endsWith('Bs') ? 'Bs.' : '$';
      diffs.push(`${labels[key]}: ${unit}${oldB[key]} -> ${unit}${newB[key]}`);
    }
  }
  return diffs.length > 0 ? diffs.join(' | ') : 'Sin cambios en valores numéricos';
}

function redactClosureForCashier(c: ClosureRecord): ClosureRecord {
  if (c.status === 'confirmado') return c;
  // In blind count mode, never expose calculated differences for pending closures
  return {
    ...c,
    matrix: {
      totalBs: 0,
      diferenciaBs: 0,
      conversionUSD: 0,
      totalUSD: 0,
      diferenciaConsolidadaUSD: 0,
      diferenciaTotalFinalUSD: 0,
      cuadreEstado: 'perfecto',
    },
  };
}

// -------------------------------------------------------------
// AUTH MIDDLEWARE
// -------------------------------------------------------------
interface AuthenticatedRequest extends Request {
  authUser?: StoredAdminUser;
}

function attachSession(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const db = loadDB();
      const user = db.administrators.find((u) => u.id === payload.userId && u.active);
      if (user) {
        req.authUser = user;
      }
    }
  }
  next();
}

function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Autenticación requerida para esta operación.' });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res
        .status(403)
        .json({ error: 'No posee permisos suficientes para ejecutar esta operación.' });
    }
    return next();
  };
}

app.use(attachSession);

// -------------------------------------------------------------
// API ROUTES
// -------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// --- AUTH ROUTES ---
app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    return res.json({ user: null });
  }
  return res.json({ user: toAuthUser(req.authUser) });
});

// Public minimal directory of active privileged users (NO PINs, NO hashes) for login selector
app.get('/api/auth/users', (req, res) => {
  const roleParam = String(req.query.role || 'admin');
  const db = loadDB();
  const allowedRoles: UserRole[] =
    roleParam === 'master' ? ['master'] : ['admin', 'master'];
  const users = db.administrators
    .filter((u) => u.active && allowedRoles.includes(u.role))
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      role: u.role,
      roleDescription: u.roleDescription,
    }));
  res.json(users);
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { userId, pin, requiredRole } = req.body || {};
  if (typeof userId !== 'string' || typeof pin !== 'string' || !userId.trim() || !pin.trim()) {
    return res.status(400).json({ error: 'Debe seleccionar un usuario e ingresar su clave personal.' });
  }
  const db = loadDB();
  const user = db.administrators.find((u) => u.id === userId && u.active);
  if (!user || !verifyPin(pin, user.pinHash)) {
    return res.status(401).json({ error: 'Clave personal de autorización incorrecta.' });
  }
  if (requiredRole === 'master' && user.role !== 'master') {
    return res.status(403).json({ error: 'Acceso denegado: esta sección requiere rol Master.' });
  }
  if (requiredRole === 'admin' && user.role !== 'admin' && user.role !== 'master') {
    return res.status(403).json({ error: 'Acceso denegado: esta sección requiere rol Administrador o Master.' });
  }

  const token = signSession({
    userId: user.id,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  });
  setSessionCookie(res, token);
  return res.json({ user: toAuthUser(user) });
});

app.post('/api/auth/verify', authRateLimit, requireRole(['admin', 'master']), (req: AuthenticatedRequest, res) => {
  const { userId, pin } = req.body || {};
  if (typeof userId !== 'string' || typeof pin !== 'string' || !userId.trim() || !pin.trim()) {
    return res.status(400).json({ error: 'Debe seleccionar un usuario e ingresar su clave personal.' });
  }
  const db = loadDB();
  const user = db.administrators.find(
    (u) => u.id === userId && u.active && (u.role === 'admin' || u.role === 'master')
  );
  if (!user || !verifyPin(pin, user.pinHash)) {
    return res.status(401).json({ error: 'Clave personal de autorización incorrecta.' });
  }
  return res.json({ user: toAuthUser(user) });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

// --- NETWORKS ---
app.get('/api/networks', (_req, res) => {
  const db = loadDB();
  res.json(db.networks);
});

app.post('/api/networks', requireRole(['admin', 'master']), async (req, res, next) => {
  try {
    const { id, name, description, color } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'El nombre de la Red es obligatorio.' });
    }
    const updated = await mutateDB((db) => {
      if (typeof id === 'string' && id.trim()) {
        const idx = db.networks.findIndex((n) => n.id === id);
        if (idx >= 0) {
          db.networks[idx] = {
            ...db.networks[idx],
            name: name.trim(),
            description: typeof description === 'string' ? description.trim() : db.networks[idx].description,
            color: typeof color === 'string' ? color : db.networks[idx].color,
          };
          return db.networks;
        }
      }
      const newNet: Network = {
        id: `net-${Date.now()}`,
        name: name.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        color: typeof color === 'string' ? color : 'purple',
        order: db.networks.length + 1,
        createdAt: new Date().toISOString(),
      };
      db.networks.push(newNet);
      return db.networks;
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/networks/:id', requireRole(['admin', 'master']), async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = loadDB();
    const linked = db.stores.filter((s) => s.networkId === id);
    if (linked.length > 0) {
      return res.status(400).json({
        error: `No se puede eliminar la Red porque tiene ${linked.length} empresa(s) asociada(s).`,
      });
    }
    const updated = await mutateDB((curr) => {
      curr.networks = curr.networks.filter((n) => n.id !== id);
      return curr.networks;
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- STORES ---
app.get('/api/stores', (_req, res) => {
  const db = loadDB();
  res.json(db.stores);
});

app.post('/api/stores', requireRole(['admin', 'master']), async (req, res, next) => {
  try {
    const { id, name, networkId, address, active } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'El nombre de la Empresa/Tienda es obligatorio.' });
    }
    if (typeof networkId !== 'string' || !networkId.trim()) {
      return res.status(400).json({ error: 'Debe seleccionar una Red válida.' });
    }
    const db = loadDB();
    if (!db.networks.some((n) => n.id === networkId)) {
      return res.status(400).json({ error: 'La Red seleccionada no existe.' });
    }
    const updated = await mutateDB((curr) => {
      if (typeof id === 'string' && id.trim()) {
        const idx = curr.stores.findIndex((s) => s.id === id);
        if (idx >= 0) {
          curr.stores[idx] = {
            ...curr.stores[idx],
            name: name.trim(),
            networkId,
            address: typeof address === 'string' ? address.trim() : curr.stores[idx].address,
            active: typeof active === 'boolean' ? active : curr.stores[idx].active,
          };
          return curr.stores;
        }
      }
      const newStore: Store = {
        id: `st-${Date.now()}`,
        name: name.trim(),
        networkId,
        address: typeof address === 'string' ? address.trim() : '',
        active: typeof active === 'boolean' ? active : true,
        createdAt: new Date().toISOString(),
      };
      curr.stores.push(newStore);
      return curr.stores;
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/stores/:id', requireRole(['admin', 'master']), async (req, res, next) => {
  try {
    const { id } = req.params;
    const updated = await mutateDB((curr) => {
      curr.stores = curr.stores.filter((s) => s.id !== id);
      return curr.stores;
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- EXCHANGE RATES ---
app.get('/api/exchange-rates', (_req, res) => {
  const db = loadDB();
  res.json(db.exchangeRates);
});

app.post('/api/exchange-rates', requireRole(['admin', 'master']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { date, rate, setBy } = req.body || {};
    if (!isValidDateString(date)) {
      return res.status(400).json({ error: 'Fecha inválida (formato requerido YYYY-MM-DD).' });
    }
    const numRate = Number(rate);
    if (!Number.isFinite(numRate) || numRate <= 0) {
      return res.status(400).json({ error: 'La tasa cambiaria debe ser un número mayor a 0.' });
    }
    const author =
      typeof setBy === 'string' && setBy.trim()
        ? setBy.trim()
        : req.authUser?.fullName || 'Administrador';

    const updated = await mutateDB((db) => {
      const idx = db.exchangeRates.findIndex((r) => r.date === date);
      if (idx >= 0) {
        db.exchangeRates[idx] = {
          ...db.exchangeRates[idx],
          rate: numRate,
          setBy: author,
          updatedAt: new Date().toISOString(),
        };
      } else {
        db.exchangeRates.unshift({
          id: `rate-${Date.now()}`,
          date,
          rate: numRate,
          setBy: author,
          updatedAt: new Date().toISOString(),
        });
      }
      return db.exchangeRates;
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- CLOSURES ---
app.get('/api/closures', (req: AuthenticatedRequest, res) => {
  const db = loadDB();
  const isPrivileged = req.authUser && (req.authUser.role === 'admin' || req.authUser.role === 'master');
  const recalculated = db.closures.map((c) => ({
    ...c,
    matrix: calculateClosureMatrix(c.breakdown, c.exchangeRate),
  }));
  if (isPrivileged) {
    return res.json(recalculated);
  }
  // Blind count protection for cashier view
  return res.json(recalculated.map(redactClosureForCashier));
});

// Create new closure (Cashier blind submission)
app.post('/api/closures', async (req: AuthenticatedRequest, res, next) => {
  try {
    const body = req.body || {};
    const breakdown = validateBreakdown(body.breakdown);
    if (!breakdown) {
      return res.status(400).json({ error: 'Desglose financiero inválido: todos los montos deben ser números mayores o iguales a 0.' });
    }
    const dateStr = isValidDateString(body.date) ? body.date : getTodayDateString();
    if (typeof body.storeId !== 'string' || !body.storeId.trim()) {
      return res.status(400).json({ error: 'Debe seleccionar una empresa/tienda válida.' });
    }
    if (typeof body.cashierName !== 'string' || !body.cashierName.trim()) {
      return res.status(400).json({ error: 'El nombre del cajero es obligatorio.' });
    }

    const db = loadDB();
    const store = db.stores.find((s) => s.id === body.storeId);
    if (!store) {
      return res.status(400).json({ error: 'La empresa/tienda seleccionada no existe.' });
    }
    const network = db.networks.find((n) => n.id === store.networkId);
    const rateForDate = getRateForDate(db, dateStr);
    const matrix = calculateClosureMatrix(breakdown, rateForDate);

    const validShifts = ['mañana', 'tarde', 'noche', 'completo'];
    const shift = validShifts.includes(body.shift) ? body.shift : 'mañana';

    const newClosure: ClosureRecord = {
      id: `cls-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      receiptCode:
        typeof body.receiptCode === 'string' && body.receiptCode.trim()
          ? body.receiptCode.trim()
          : `FV-${dateStr.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      date: dateStr,
      networkId: store.networkId,
      networkName: network?.name || 'Red',
      storeId: store.id,
      storeName: store.name,
      registerNumber:
        typeof body.registerNumber === 'string' && body.registerNumber.trim()
          ? body.registerNumber.trim()
          : 'Caja 01',
      cashierName: body.cashierName.trim(),
      shift,
      exchangeRate: rateForDate,
      breakdown,
      matrix,
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      status: 'pendiente',
      createdAt: new Date().toISOString(),
      auditLog: [],
    };

    await mutateDB((curr) => {
      curr.closures.unshift(newClosure);
    });

    const isPrivileged = req.authUser && (req.authUser.role === 'admin' || req.authUser.role === 'master');
    res.status(201).json(isPrivileged ? newClosure : redactClosureForCashier(newClosure));
  } catch (err) {
    next(err);
  }
});

// Edit existing closure (Admin / Master only, mandatory audit reason)
app.put('/api/closures/:id', requireRole(['admin', 'master']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { id } = req.params;
    const { breakdown: rawBreakdown, exchangeRate, adminNotes, reason, actingAdminId } = req.body || {};
    const breakdown = validateBreakdown(rawBreakdown);
    if (!breakdown) {
      return res.status(400).json({ error: 'Desglose financiero inválido.' });
    }
    const numRate = Number(exchangeRate);
    if (!Number.isFinite(numRate) || numRate <= 0) {
      return res.status(400).json({ error: 'La tasa cambiaria debe ser mayor a 0.' });
    }
    if (typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({ error: 'Debe indicar el motivo del cambio para la bitácora de auditoría.' });
    }

    const updated = await mutateDB((db) => {
      const idx = db.closures.findIndex((c) => c.id === id);
      if (idx < 0) return null;

      const existing = db.closures[idx];
      const actingUser =
        (typeof actingAdminId === 'string'
          ? db.administrators.find((u) => u.id === actingAdminId && u.active)
          : null) || req.authUser!;

      const diffDetails = formatBreakdownDiff(
        existing.breakdown,
        breakdown,
        existing.exchangeRate,
        numRate
      );

      const newEntry: ClosureAuditEntry = {
        id: `aud-${Date.now()}`,
        adminId: actingUser.id,
        adminName: actingUser.fullName,
        timestamp: new Date().toISOString(),
        reason: reason.trim(),
        details: diffDetails,
      };

      const updatedClosure: ClosureRecord = {
        ...existing,
        exchangeRate: numRate,
        breakdown,
        matrix: calculateClosureMatrix(breakdown, numRate),
        adminNotes: typeof adminNotes === 'string' ? adminNotes.trim() : existing.adminNotes,
        auditLog: [newEntry, ...(existing.auditLog || [])],
      };

      db.closures[idx] = updatedClosure;
      return updatedClosure;
    });

    if (!updated) {
      return res.status(404).json({ error: 'Cierre de caja no encontrado.' });
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Confirm closure (Admin / Master only; supports atomic edit+confirm with mandatory auditLog)
app.patch('/api/closures/:id/confirm', requireRole(['admin', 'master']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { id } = req.params;
    const { adminNotes, actingAdminId, breakdown: rawBreakdown, exchangeRate, reason } = req.body || {};

    let editedBreakdown: PaymentBreakdown | null = null;
    let editedRate: number | null = null;

    if (rawBreakdown !== undefined) {
      editedBreakdown = validateBreakdown(rawBreakdown);
      if (!editedBreakdown) {
        return res.status(400).json({ error: 'Desglose financiero inválido.' });
      }
      const numRate = Number(exchangeRate);
      if (!Number.isFinite(numRate) || numRate <= 0) {
        return res.status(400).json({ error: 'La tasa cambiaria debe ser mayor a 0.' });
      }
      editedRate = numRate;
      if (typeof reason !== 'string' || !reason.trim()) {
        return res.status(400).json({
          error: 'Debe indicar el motivo del cambio al confirmar un cierre con modificaciones.',
        });
      }
    }

    const result = await mutateDB((db) => {
      const idx = db.closures.findIndex((c) => c.id === id);
      if (idx < 0) return { error: 'not_found' as const };
      const existing = db.closures[idx];
      if (existing.status === 'confirmado') {
        return { error: 'already_confirmed' as const };
      }

      const actingUser =
        (typeof actingAdminId === 'string'
          ? db.administrators.find((u) => u.id === actingAdminId && u.active)
          : null) || req.authUser!;

      const finalBreakdown = editedBreakdown || existing.breakdown;
      const finalRate = editedRate ?? existing.exchangeRate;
      const nowIso = new Date().toISOString();

      const auditLog = [...(existing.auditLog || [])];
      if (editedBreakdown && editedRate !== null) {
        const diffDetails = formatBreakdownDiff(
          existing.breakdown,
          editedBreakdown,
          existing.exchangeRate,
          editedRate
        );
        auditLog.unshift({
          id: `aud-${Date.now()}`,
          adminId: actingUser.id,
          adminName: actingUser.fullName,
          timestamp: nowIso,
          reason: String(reason).trim(),
          details: diffDetails,
        });
      }

      const confirmed: ClosureRecord = {
        ...existing,
        breakdown: finalBreakdown,
        exchangeRate: finalRate,
        matrix: calculateClosureMatrix(finalBreakdown, finalRate),
        status: 'confirmado',
        confirmedAt: nowIso,
        confirmedBy: actingUser.fullName,
        confirmedByAdminId: actingUser.id,
        adminNotes: typeof adminNotes === 'string' ? adminNotes.trim() : existing.adminNotes,
        auditLog,
      };
      db.closures[idx] = confirmed;
      return { closure: confirmed };
    });

    if ('error' in result) {
      if (result.error === 'not_found') {
        return res.status(404).json({ error: 'Registro de cierre no encontrado.' });
      }
      return res.status(409).json({ error: 'Este cierre de caja ya fue confirmado anteriormente.' });
    }

    res.json(result.closure);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/closures/:id', requireRole(['admin', 'master']), async (req, res, next) => {
  try {
    const { id } = req.params;
    await mutateDB((db) => {
      db.closures = db.closures.filter((c) => c.id !== id);
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- SETTINGS ---
app.get('/api/settings', (_req, res) => {
  const db = loadDB();
  res.json({ defaultExchangeRate: db.settings.defaultExchangeRate });
});

app.post('/api/settings', requireRole(['master']), async (req, res, next) => {
  try {
    const { defaultExchangeRate } = req.body || {};
    const numRate = Number(defaultExchangeRate);
    if (defaultExchangeRate !== undefined && (!Number.isFinite(numRate) || numRate <= 0)) {
      return res.status(400).json({ error: 'La tasa por defecto debe ser un número mayor a 0.' });
    }
    const updated = await mutateDB((db) => {
      if (defaultExchangeRate !== undefined) {
        db.settings.defaultExchangeRate = numRate;
      }
      return { defaultExchangeRate: db.settings.defaultExchangeRate };
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// --- ADMINISTRATORS (Master only for writes, Admin/Master for read; NEVER exposes PINs) ---
app.get('/api/administrators', requireRole(['admin', 'master']), (_req, res) => {
  const db = loadDB();
  res.json(db.administrators.map(sanitizeAdmin));
});

app.post('/api/administrators', requireRole(['master']), async (req, res, next) => {
  try {
    const { id, fullName, pin, role, roleDescription, storeId, active } = req.body || {};
    if (typeof fullName !== 'string' || !fullName.trim()) {
      return res.status(400).json({ error: 'El nombre completo del usuario es obligatorio.' });
    }
    const validRoles: UserRole[] = ['master', 'admin', 'cajero'];
    const targetRole: UserRole = validRoles.includes(role) ? role : 'admin';

    const result = await mutateDB((db) => {
      if (typeof id === 'string' && id.trim()) {
        const idx = db.administrators.findIndex((a) => a.id === id);
        if (idx >= 0) {
          const existing = db.administrators[idx];
          // Prevent deactivating or demoting the last active master
          const isDemotingOrDeactivating =
            existing.role === 'master' &&
            (targetRole !== 'master' || active === false);
          if (isDemotingOrDeactivating) {
            const otherActiveMasters = db.administrators.filter(
              (a) => a.id !== existing.id && a.role === 'master' && a.active
            );
            if (otherActiveMasters.length === 0) {
              return { error: 'Debe existir al menos un usuario Master activo en el sistema.' };
            }
          }

          db.administrators[idx] = {
            ...existing,
            fullName: fullName.trim(),
            role: targetRole,
            roleDescription:
              typeof roleDescription === 'string' ? roleDescription.trim() : existing.roleDescription,
            storeId: typeof storeId === 'string' ? storeId : existing.storeId,
            active: typeof active === 'boolean' ? active : existing.active,
            pinHash:
              typeof pin === 'string' && pin.trim().length > 0
                ? hashPin(pin)
                : existing.pinHash,
          };
          return { users: db.administrators.map(sanitizeAdmin) };
        }
      }

      if (typeof pin !== 'string' || pin.trim().length < 4) {
        return { error: 'La clave personal debe tener al menos 4 caracteres.' };
      }

      const newUser: StoredAdminUser = {
        id: `adm-${Date.now()}`,
        fullName: fullName.trim(),
        pinHash: hashPin(pin),
        role: targetRole,
        roleDescription:
          typeof roleDescription === 'string' && roleDescription.trim()
            ? roleDescription.trim()
            : targetRole === 'master'
            ? 'SuperAdmin Master (Control Total)'
            : targetRole === 'cajero'
            ? 'Cajero Autorizado'
            : 'Administrador Autorizado',
        storeId: typeof storeId === 'string' ? storeId : undefined,
        active: typeof active === 'boolean' ? active : true,
        createdAt: new Date().toISOString(),
      };
      db.administrators.push(newUser);
      return { users: db.administrators.map(sanitizeAdmin) };
    });

    if ('error' in result) {
      return res.status(400).json({ error: result.error });
    }
    res.json(result.users);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/administrators/:id', requireRole(['master']), async (req: AuthenticatedRequest, res, next) => {
  try {
    const { id } = req.params;
    const result = await mutateDB((db) => {
      const target = db.administrators.find((a) => a.id === id);
      if (!target) return { users: db.administrators.map(sanitizeAdmin) };
      if (target.role === 'master') {
        const otherActiveMasters = db.administrators.filter(
          (a) => a.id !== id && a.role === 'master' && a.active
        );
        if (otherActiveMasters.length === 0) {
          return { error: 'No se puede eliminar al último usuario Master activo del sistema.' };
        }
      }
      db.administrators = db.administrators.filter((a) => a.id !== id);
      return { users: db.administrators.map(sanitizeAdmin) };
    });
    if ('error' in result) {
      return res.status(400).json({ error: result.error });
    }
    res.json(result.users);
  } catch (err) {
    next(err);
  }
});

// --- RESET (Master only, disabled in production) ---
app.post('/api/reset', requireRole(['master']), async (_req, res, next) => {
  try {
    if (IS_PROD) {
      return res.status(403).json({ error: 'El reinicio de base de datos está deshabilitado en producción.' });
    }
    await mutateDB(() => {
      dbCache = buildSeedDB();
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// 404 JSON for unknown API routes (never fall through to SPA index.html)
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Endpoint de API no encontrado.' });
});

// Global error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

// -------------------------------------------------------------
// VITE / STATIC SERVING
// -------------------------------------------------------------
async function startServer() {
  // Ensure DB is loaded/seeded on startup
  loadDB();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FV GRUPO Cash Register Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
