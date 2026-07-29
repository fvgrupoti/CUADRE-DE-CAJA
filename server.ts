import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// File storage persistence directory
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Memory DB initial state
interface DB {
  networks: any[];
  stores: any[];
  exchangeRates: any[];
  closures: any[];
  settings: any;
  administrators: any[];
}

function loadDB(): DB {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to load db.json, using defaults:', e);
  }
  return {
    networks: [],
    stores: [],
    exchangeRates: [],
    closures: [],
    settings: { adminPin: 'admin123', defaultExchangeRate: 62.50 },
    administrators: [],
  };
}

function saveDB(data: Partial<DB>) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const current = loadDB();
    const updated = { ...current, ...data };
    fs.writeFileSync(DB_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to save db.json:', e);
  }
}

// -------------------------------------------------------------
// API ROUTES
// -------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Networks
app.get('/api/networks', (req, res) => {
  const db = loadDB();
  res.json(db.networks || []);
});

app.post('/api/networks', (req, res) => {
  const networks = req.body;
  saveDB({ networks });
  res.json({ success: true, count: networks.length });
});

app.delete('/api/networks/:id', (req, res) => {
  const { id } = req.params;
  const db = loadDB();
  const updated = (db.networks || []).filter((n: any) => n.id !== id);
  saveDB({ networks: updated });
  res.json({ success: true });
});

// Stores
app.get('/api/stores', (req, res) => {
  const db = loadDB();
  res.json(db.stores || []);
});

app.post('/api/stores', (req, res) => {
  const stores = req.body;
  saveDB({ stores });
  res.json({ success: true, count: stores.length });
});

app.delete('/api/stores/:id', (req, res) => {
  const { id } = req.params;
  const db = loadDB();
  const updated = (db.stores || []).filter((s: any) => s.id !== id);
  saveDB({ stores: updated });
  res.json({ success: true });
});

// Exchange Rates
app.get('/api/exchange-rates', (req, res) => {
  const db = loadDB();
  res.json(db.exchangeRates || []);
});

app.post('/api/exchange-rates', (req, res) => {
  const { date, rate, setBy } = req.body;
  const db = loadDB();
  const rates = db.exchangeRates || [];
  const idx = rates.findIndex((r: any) => r.date === date);

  if (idx >= 0) {
    rates[idx] = { ...rates[idx], rate, setBy, updatedAt: new Date().toISOString() };
  } else {
    rates.unshift({
      id: `rate-${Date.now()}`,
      date,
      rate,
      setBy: setBy || 'Administrador',
      updatedAt: new Date().toISOString(),
    });
  }

  saveDB({ exchangeRates: rates });
  res.json(rates);
});

// Closures
app.get('/api/closures', (req, res) => {
  const db = loadDB();
  res.json(db.closures || []);
});

app.post('/api/closures', (req, res) => {
  const closure = req.body;
  const db = loadDB();
  const closures = db.closures || [];
  const idx = closures.findIndex((c: any) => c.id === closure.id);

  if (idx >= 0) {
    closures[idx] = closure;
  } else {
    closures.unshift(closure);
  }

  saveDB({ closures });
  res.json(closure);
});

app.patch('/api/closures/:id/confirm', (req, res) => {
  const { id } = req.params;
  const { confirmedBy, adminNotes } = req.body;
  const db = loadDB();
  const closures = db.closures || [];
  const idx = closures.findIndex((c: any) => c.id === id);

  if (idx >= 0) {
    closures[idx] = {
      ...closures[idx],
      status: 'confirmado',
      confirmedAt: new Date().toISOString(),
      confirmedBy: confirmedBy || 'Administrador',
      adminNotes: adminNotes !== undefined ? adminNotes : closures[idx].adminNotes,
    };
    saveDB({ closures });
    return res.json(closures[idx]);
  }

  res.status(404).json({ error: 'Closure record not found' });
});

app.delete('/api/closures/:id', (req, res) => {
  const { id } = req.params;
  const db = loadDB();
  const updated = (db.closures || []).filter((c: any) => c.id !== id);
  saveDB({ closures: updated });
  res.json({ success: true });
});

// Settings
app.get('/api/settings', (req, res) => {
  const db = loadDB();
  res.json(db.settings || { adminPin: 'admin123', defaultExchangeRate: 62.50 });
});

app.post('/api/settings', (req, res) => {
  const newSettings = req.body;
  const db = loadDB();
  const updated = { ...(db.settings || {}), ...newSettings };
  saveDB({ settings: updated });
  res.json(updated);
});

// Administrators
app.get('/api/administrators', (req, res) => {
  const db = loadDB();
  res.json(db.administrators || []);
});

app.post('/api/administrators', (req, res) => {
  const administrators = req.body;
  saveDB({ administrators });
  res.json({ success: true, count: Array.isArray(administrators) ? administrators.length : 1 });
});

app.delete('/api/administrators/:id', (req, res) => {
  const { id } = req.params;
  const db = loadDB();
  const updated = (db.administrators || []).filter((a: any) => a.id !== id);
  saveDB({ administrators: updated });
  res.json({ success: true });
});

// Reset
app.post('/api/reset', (req, res) => {
  saveDB({
    networks: [],
    stores: [],
    exchangeRates: [],
    closures: [],
    settings: { adminPin: 'admin123', defaultExchangeRate: 62.50 },
    administrators: [],
  });
  res.json({ success: true });
});

// -------------------------------------------------------------
// VITE / STATIC SERVING
// -------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FV GRUPO Cash Register Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
