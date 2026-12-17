import { decimal, toMinor } from './numbers';
import { MAX_ASSETS, type Asset, type Portfolio, type Theme } from './portfolio';

const PORTFOLIO_KEY = 'pai-v1';
const THEME_KEY = 'pai-theme';
const SAVE_ERROR = 'Could not save on this device. Check browser storage settings before closing Pai.';

function isNonnegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isAsset(value: unknown): value is Asset {
  if (!value || typeof value !== 'object') return false;
  const asset = value as Partial<Asset>;
  return typeof asset.name === 'string' && isNonnegativeNumber(asset.target) && isNonnegativeNumber(asset.value);
}

export function loadPortfolio(): Portfolio {
  try {
    const saved: Partial<Portfolio> | null = JSON.parse(localStorage.getItem(PORTFOLIO_KEY) ?? 'null');
    if (Array.isArray(saved?.assets) && saved.assets.length <= MAX_ASSETS &&
        saved.assets.every(isAsset) && isNonnegativeNumber(saved.deposit)) {
      return {
        assets: saved.assets.map(({ name, target, value }) => ({
          name: /^Актив [ABC]$/.test(name) ? name.replace('Актив', 'Asset') : name,
          value: decimal(value),
          target: toMinor(target, 100) / 100
        })),
        deposit: decimal(saved.deposit),
        currency: saved.currency === 'USD' ? 'USD' : 'EUR'
      };
    }
  } catch {
    // Invalid or inaccessible storage opens as a fresh portfolio.
  }
  return { assets: [], deposit: 1000, currency: 'EUR' };
}

export function savePortfolio(portfolio: Portfolio) {
  try {
    localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(portfolio));
    return '';
  } catch {
    return SAVE_ERROR;
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = theme === 'dark' ? '#0c1422' : '#f2f6fc';
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The theme still works for this page when storage is unavailable.
  }
}
