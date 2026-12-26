/**
 * Odoo JSON-RPC Client for POS Session & Payment Reconciliation
 * Uses Node.js native fetch (no external dependencies).
 */

export interface StoredOdooConfig {
  enabled: boolean;
  url: string;
  database: string;
  username: string;
  apiKey: string;
  bsAmountField: string;
  companyIds?: number[];
  webhookSecret: string;
  lastSyncAt?: string;
}

export interface FetchedOdooSessionPayload {
  odooSessionId: number;
  sessionName: string;
  companyId?: number;
  companyName: string;
  posConfigName: string;
  cashierName: string;
  date: string;
  startAt?: string;
  stopAt?: string;
  odooState: string;
  lines: Array<{
    paymentMethodId: number;
    paymentMethodName: string;
    paymentCount: number;
    expectedUSD: number;
    expectedBs: number;
  }>;
}

const CANDIDATE_BS_FIELDS = [
  'amount_bs',
  'monto_bs',
  'amount_otra_moneda',
  'monto_otra_moneda',
  'amount_ref',
  'amount_currency',
  'amount_in_currency',
  'foreign_amount',
  'x_amount_bs',
  'x_monto_bs',
  'x_studio_monto_bs',
];

function normalizeOdooUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function jsonRpcCall<T>(
  baseUrl: string,
  service: 'common' | 'object',
  method: string,
  args: unknown[]
): Promise<T> {
  const endpoint = `${normalizeOdooUrl(baseUrl)}/jsonrpc`;
  const payload = {
    jsonrpc: '2.0',
    method: 'call',
    params: {
      service,
      method,
      args,
    },
    id: Date.now(),
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al conectar con Odoo (${endpoint}).`);
  }

  const body = (await res.json()) as {
    result?: T;
    error?: { message?: string; data?: { message?: string } };
  };

  if (body.error) {
    const detail = body.error.data?.message || body.error.message || 'Error JSON-RPC de Odoo';
    throw new Error(`Odoo error: ${detail}`);
  }

  return body.result as T;
}

async function authenticateOdoo(config: StoredOdooConfig): Promise<number> {
  if (!config.url || !config.database || !config.username || !config.apiKey) {
    throw new Error('Configuración de Odoo incompleta (URL, Base de Datos, Usuario y API Key son obligatorios).');
  }
  const uid = await jsonRpcCall<number | false>(config.url, 'common', 'authenticate', [
    config.database,
    config.username,
    config.apiKey,
    {},
  ]);
  if (!uid || typeof uid !== 'number') {
    throw new Error('Credenciales de Odoo inválidas (verifique Base de Datos, Usuario y API Key).');
  }
  return uid;
}

async function executeKw<T>(
  config: StoredOdooConfig,
  uid: number,
  model: string,
  method: string,
  args: unknown[] = [],
  kwargs: Record<string, unknown> = {}
): Promise<T> {
  return jsonRpcCall<T>(config.url, 'object', 'execute_kw', [
    config.database,
    uid,
    config.apiKey,
    model,
    method,
    args,
    kwargs,
  ]);
}

async function detectBsFields(
  config: StoredOdooConfig,
  uid: number
): Promise<string[]> {
  const fields = await executeKw<Record<string, { type: string; string?: string }>>(
    config,
    uid,
    'pos.payment',
    'fields_get',
    [],
    { attributes: ['type', 'string'] }
  );

  const numericTypes = new Set(['monetary', 'float']);
  const found: string[] = [];

  for (const candidate of CANDIDATE_BS_FIELDS) {
    if (fields[candidate] && numericTypes.has(fields[candidate].type)) {
      found.push(candidate);
    }
  }

  // Also detect any other numeric field whose label mentions "otra", "bs", "bolivar", "ref"
  for (const [fieldName, meta] of Object.entries(fields)) {
    if (fieldName === 'amount' || found.includes(fieldName)) continue;
    if (!numericTypes.has(meta.type)) continue;
    const label = (meta.string || '').toLowerCase();
    if (
      label.includes('otra') ||
      label.includes('bs') ||
      label.includes('bolívar') ||
      label.includes('bolivar') ||
      label.includes('ref')
    ) {
      found.push(fieldName);
    }
  }

  return found;
}

export async function testOdooConnection(config: StoredOdooConfig): Promise<{
  ok: boolean;
  uid: number;
  serverVersion: string;
  detectedBsFields: string[];
}> {
  const versionInfo = await jsonRpcCall<{ server_version?: string }>(
    config.url,
    'common',
    'version',
    []
  );
  const uid = await authenticateOdoo(config);
  const detectedBsFields = await detectBsFields(config, uid);
  return {
    ok: true,
    uid,
    serverVersion: versionInfo?.server_version || 'Desconocida',
    detectedBsFields,
  };
}

export async function fetchOdooPosSessions(
  config: StoredOdooConfig,
  options: {
    sessionId?: number;
    sessionName?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  } = {}
): Promise<FetchedOdooSessionPayload[]> {
  const uid = await authenticateOdoo(config);

  // Resolve secondary currency (Bs) field on pos.payment
  const detectedBsFields = await detectBsFields(config, uid);
  let activeBsField: string | null = null;
  if (config.bsAmountField && detectedBsFields.includes(config.bsAmountField)) {
    activeBsField = config.bsAmountField;
  } else if (config.bsAmountField) {
    // Allow explicit custom field name even if label didn't match heuristics
    activeBsField = config.bsAmountField;
  } else if (detectedBsFields.length > 0) {
    activeBsField = detectedBsFields[0];
  }

  // Build search domain for pos.session
  const domain: unknown[] = [];
  if (options.sessionId) {
    domain.push(['id', '=', options.sessionId]);
  } else if (options.sessionName && options.sessionName.trim()) {
    domain.push(['name', 'ilike', options.sessionName.trim()]);
  } else {
    domain.push(['state', 'in', ['closing_control', 'closed']]);
    if (options.startDate) {
      domain.push(['stop_at', '>=', `${options.startDate} 00:00:00`]);
    }
    if (options.endDate) {
      domain.push(['stop_at', '<=', `${options.endDate} 23:59:59`]);
    }
  }

  if (Array.isArray(config.companyIds) && config.companyIds.length > 0) {
    domain.push(['company_id', 'in', config.companyIds]);
  }

  const sessions = await executeKw<
    Array<{
      id: number;
      name: string;
      state: string;
      start_at?: string | false;
      stop_at?: string | false;
      user_id?: [number, string] | false;
      config_id?: [number, string] | false;
      company_id?: [number, string] | false;
    }>
  >(config, uid, 'pos.session', 'search_read', [domain], {
    fields: ['id', 'name', 'state', 'start_at', 'stop_at', 'user_id', 'config_id', 'company_id'],
    limit: options.limit || 20,
    order: 'id desc',
  });

  const results: FetchedOdooSessionPayload[] = [];

  for (const session of sessions) {
    const groupFields = ['payment_method_id', 'amount'];
    if (activeBsField) {
      groupFields.push(activeBsField);
    }

    let groupedPayments: Array<Record<string, unknown>> = [];
    try {
      groupedPayments = await executeKw<Array<Record<string, unknown>>>(
        config,
        uid,
        'pos.payment',
        'read_group',
        [[['session_id', '=', session.id]], groupFields, ['payment_method_id']],
        { lazy: false }
      );
    } catch {
      // Fallback without custom Bs field if field name does not exist in this Odoo DB
      groupedPayments = await executeKw<Array<Record<string, unknown>>>(
        config,
        uid,
        'pos.payment',
        'read_group',
        [[['session_id', '=', session.id]], ['payment_method_id', 'amount'], ['payment_method_id']],
        { lazy: false }
      );
    }

    const lines = groupedPayments.map((grp) => {
      const methodTuple = Array.isArray(grp.payment_method_id)
        ? (grp.payment_method_id as [number, string])
        : [0, 'Método Desconocido'];
      const count = Number(grp.__count ?? grp.payment_method_id_count ?? 0);
      const amountUSD = Number(grp.amount ?? 0);
      const amountBs = activeBsField ? Number(grp[activeBsField] ?? 0) : 0;

      return {
        paymentMethodId: Number(methodTuple[0]) || 0,
        paymentMethodName: String(methodTuple[1] || 'Método Desconocido'),
        paymentCount: count,
        expectedUSD: Number.isFinite(amountUSD) ? amountUSD : 0,
        expectedBs: Number.isFinite(amountBs) ? amountBs : 0,
      };
    });

    const rawDate =
      (typeof session.stop_at === 'string' && session.stop_at) ||
      (typeof session.start_at === 'string' && session.start_at) ||
      new Date().toISOString();
    const dateStr = rawDate.slice(0, 10);

    results.push({
      odooSessionId: session.id,
      sessionName: session.name,
      companyId: Array.isArray(session.company_id) ? session.company_id[0] : undefined,
      companyName: Array.isArray(session.company_id) ? session.company_id[1] : 'FV GRUPO',
      posConfigName: Array.isArray(session.config_id) ? session.config_id[1] : 'Caja POS',
      cashierName: Array.isArray(session.user_id) ? session.user_id[1] : 'Cajero POS',
      date: dateStr,
      startAt: typeof session.start_at === 'string' ? session.start_at : undefined,
      stopAt: typeof session.stop_at === 'string' ? session.stop_at : undefined,
      odooState: session.state || 'closed',
      lines,
    });
  }

  return results;
}
