import { decimal, MAX_AMOUNT } from './numbers.ts';
import { MAX_ASSETS, type Asset, type Currency } from './portfolio.ts';

export type Position = { id: string; ticker: string; name?: string; quantity?: number; price?: number; priceCurrency?: Currency; value: number };
export type Snapshot = { version: 1; updatedAt: string; currency: Currency; cash?: number; assets: Position[] };
export type Source = {
  enabled: boolean;
  endpoint: string;
  auto: boolean;
  snapshot: Snapshot;
  targets: number[];
  synced: number;
  displayCurrency?: Currency;
  deposits?: Partial<Record<Currency, number>>;
  retained?: string[];
};

export function endpointUrl(input: string) {
  let url: URL;
  try { url = new URL(input); } catch { throw Error('Enter an HTTPS address.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw Error('Use HTTPS without credentials, query parameters or fragments.');
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/v1\/portfolio$/, '') + '/v1/portfolio';
  return url.href;
}

const validNumber = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MAX_AMOUNT;
const label = (s: unknown) => typeof s === 'string' && s.length <= 160 && s.trim() === s && s.length > 0;

export function parseSnapshot(input: unknown): Snapshot {
  const data = input as Snapshot;
  if (data?.version !== 1) throw Error('Expected Pai Portfolio API v1.');
  const { currency, updatedAt, cash, assets } = data;
  if (currency !== 'EUR' && currency !== 'USD') throw Error('Only EUR and USD are supported.');
  if (typeof updatedAt !== 'string' || !/^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:\d\d)$/.test(updatedAt)
    || !Number.isFinite(Date.parse(updatedAt)) || Date.parse(updatedAt) > Date.now() + 300000)
    throw Error('Invalid update time.');
  if (cash !== undefined && !validNumber(cash)) throw Error('Invalid cash balance.');
  if (!Array.isArray(assets) || assets.length > MAX_ASSETS) throw Error('Expected up to 20 assets.');
  const ids = new Set<string>();
  const positions = assets.map(item => {
    const { id, ticker, name, quantity, price, priceCurrency, value } = item ?? {};
    if (!label(id) || ids.has(id) || !label(ticker) || ticker.length > 32 ||
        (name !== undefined && !label(name)) || !validNumber(value) ||
        (quantity !== undefined && !validNumber(quantity)) ||
        (priceCurrency !== undefined && (price === undefined || !['EUR','USD'].includes(priceCurrency))) ||
        (price !== undefined && (!validNumber(price) || price < 1e-12)))
      throw Error('Invalid position or duplicate ID.');
    ids.add(id);
    return { id, ticker, name, quantity, price, priceCurrency, value: decimal(value) };
  });
  return { version: 1, currency, updatedAt, cash: cash === undefined ? undefined : decimal(cash), assets: positions };
}

// Multiply decimal quantities and quotes before rounding once to cents.
function marketValue(quantity: number, price: number) {
  const parts = (n: number) => {
    const [digits, exponent = '0'] = String(n).split('e');
    const fraction = digits.split('.')[1] ?? '';
    return { units: BigInt(digits.replace('.', '')), scale: fraction.length - Number(exponent) };
  };
  const q = parts(quantity), p = parts(price);
  const divisor = 10n ** BigInt(q.scale + p.scale);
  return Number((q.units * p.units * 100n + divisor / 2n) / divisor) / 100;
}

function quotedValue(p: Position, code: Currency) {
  if (p.quantity === 0 && p.value === 0) return 0;
  if (p.priceCurrency !== code || !p.price || !p.quantity) return;
  const amount = marketValue(p.quantity, p.price);
  if (amount <= MAX_AMOUNT) return amount;
}

export function canDisplay(snapshot: Snapshot, code: Currency) {
  return code === snapshot.currency || (snapshot.assets.some(p => p.quantity && p.priceCurrency === code) &&
    snapshot.assets.every(p => quotedValue(p, code) !== undefined));
}

export function displayCurrency(source: Source) {
  const { snapshot, displayCurrency: preferred } = source;
  return preferred && canDisplay(snapshot, preferred) ? preferred : snapshot.currency;
}

export function positions(source: Source): Asset[] {
  const currency = displayCurrency(source);
  return source.snapshot.assets.map((p, i) => {
    const { id, ticker, quantity } = p;
    const account = currency === source.snapshot.currency;
    const value = account ? p.value : quotedValue(p, currency)!;
    const direct = (p.priceCurrency ?? source.snapshot.currency) === currency;
    const estimated = !direct && !!quantity && value > 0;
    const price = direct ? p.price : estimated ? value / quantity! : undefined;
    return { id, name: ticker, quantity, price, estimated, value, target: source.targets[i] };
  });
}

export function availableCash(source: Source) {
  return displayCurrency(source) === source.snapshot.currency ? source.snapshot.cash : undefined;
}

// A routine refresh can update prices but cannot change the portfolio's membership.
export function refresh(source: Source, next: Snapshot): Source | null {
  if (next.currency !== source.snapshot.currency) throw Error('Currency changed. Test the connection again.');
  if (Date.parse(next.updatedAt) < Date.parse(source.snapshot.updatedAt)) throw Error('The source returned older data.');
  const byId = new Map(next.assets.map(p => [p.id, p]));
  const previous = source.snapshot.assets;
  // Explicitly retained closed positions stay at zero until they reappear.
  for (const p of previous) {
    if (source.retained?.includes(p.id) && !byId.has(p.id)) byId.set(p.id, p);
  }
  if (!next.assets.length || previous.length !== byId.size || previous.some(p => !byId.has(p.id))) return null;
  const assets = previous.map(p => byId.get(p.id)!);
  const retained = source.retained?.filter(id => !next.assets.some(p => p.id === id));
  return { ...source, retained, snapshot: { ...next, assets }, synced: Date.now() };
}

// External sources are untrusted. Never display arbitrary upstream error messages.
const gatewayErrors = new Map([
  ['ACCOUNT_HTTP_403', 'Check account read permission and IP restrictions.'],
  ['POSITIONS_HTTP_403', 'Check portfolio read permission and IP restrictions.'],
  ['ACCOUNT_HTTP_401', 'Check broker credentials and demo/live mode.'],
  ['POSITIONS_HTTP_401', 'Check broker credentials and demo/live mode.'],
  ['UNSUPPORTED_CURRENCY', 'Only EUR and USD accounts are supported.'],
  ['TOO_MANY_ASSETS', 'Maximum 20 positions.'],
  ['BROKER_TIMEOUT', 'Broker timed out. Try again later.'],
  ['BROKER_CONNECTION', 'Adapter could not reach the broker.'],
  ['RATE_LIMIT_BINDING', 'Check the adapter rate limit binding.'],
  ...['INVALID_OBJECT','INVALID_AMOUNT','INVALID_LABEL','INVALID_POSITION_LIST',
    'CURRENCY_MISMATCH','DUPLICATE_LISTING','POSITIONS_INVALID_JSON','ACCOUNT_INVALID_JSON']
    .map(code => [code, 'Invalid portfolio response.'] as const)
]);

export async function fetchPortfolio(endpoint: string, token: string) {
  const url = endpointUrl(endpoint);
  if (!/^[\x21-\x7e]+$/.test(token)) throw Error('Enter a valid adapter token.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json, application/vnd.pai.price-currency+json' },
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: controller.signal
    }).catch(() => { throw Error('Cannot reach source. Check connection and CORS.'); });
    if ([401, 403].includes(response.status)) throw Error('Access denied. Check your adapter token.');
    if (response.status === 429) throw Error('Rate limit reached. Try again later.');
    if (response.status === 502) {
      const body = await response.json().catch(() => null);
      const code = body?.code;
      if (typeof code === 'string') {
        const hint = gatewayErrors.get(code);
        if (hint) throw Error(hint + ' (' + code + ')');
        if (/^(ACCOUNT|POSITIONS)_HTTP_[1-5][0-9]{2}$/.test(code))
          throw Error('Broker request failed (' + code + ').');
      }
    }
    if (!response.ok) throw Error('Source unavailable (' + response.status + ').');
    return parseSnapshot(await response.json().catch(() => { throw Error('Invalid JSON response.'); }));
  } finally { clearTimeout(timer); }
}

const key = 'pai-custom-v1';
const tokenKey = 'pai-custom-token';

export function loadSource(): Source | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null') as Source;
    if (!data) return;
    const snapshot = parseSnapshot(data.snapshot);
    if (!snapshot.assets.length || !Array.isArray(data.targets) || data.targets.length !== snapshot.assets.length ||
      !data.targets.every(t => validNumber(t) && t <= 100) || !Number.isFinite(data.synced)) return;
    const retained = snapshot.assets.filter(p => p.value === 0 && p.quantity === 0 &&
      Array.isArray(data.retained) && data.retained.includes(p.id)).map(p => p.id);
    const deposits: Source['deposits'] = {};
    for (const code of ['EUR','USD'] as const) {
      const amount = data.deposits?.[code];
      if (validNumber(amount)) deposits[code] = decimal(amount);
    }
    const displayCurrency = data.displayCurrency === 'EUR' || data.displayCurrency === 'USD'
      ? data.displayCurrency : undefined;
    return { snapshot, retained, displayCurrency, deposits, endpoint: endpointUrl(data.endpoint), enabled: data.enabled === true,
      auto: data.auto === true, synced: data.synced, targets: data.targets };
  } catch { return; }
}

export function loadToken(endpoint?: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(tokenKey) || 'null');
    return saved && saved.endpoint === endpoint && typeof saved.token === 'string' ? saved.token as string : '';
  } catch { return ''; }
}

export function storeSource(source?: Source, token?: string) {
  try {
    if (token !== undefined || !source) localStorage.removeItem(tokenKey);
    if (source) localStorage.setItem(key, JSON.stringify(source));
    else localStorage.removeItem(key);
    if (source && token) localStorage.setItem(tokenKey, JSON.stringify({ endpoint: source.endpoint, token }));
    return '';
  } catch { return 'Could not save source settings. Check browser storage.'; }
}
