export type Asset = { name: string; target: number; value: number; id?: string; quantity?: number; estimated?: boolean; price?: number };
export type Currency = 'EUR' | 'USD';
export type Portfolio = { assets: Asset[]; deposit: number; currency: Currency };
export type Theme = 'dark' | 'light';

export const MAX_ASSETS = 20;
export const TARGET_TOTAL = 10000;
export const currencySymbols: Record<Currency, string> = { EUR: '€', USD: '$' };

const colors = ['#3298f6', '#8d8bfa', '#4ac9d4', '#e19de6', '#f7b86e', '#70bbda', '#f58da7', '#8d9fb9', '#eccd70', '#78d4ab'];
export const assetColor = (index: number) => colors[index % colors.length];

const decimalFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integerFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const formatAmount = (value: number) => decimalFormat.format(value);
export const formatInteger = (value: number) => integerFormat.format(value);
export const percent = (value: number) => `${formatAmount(value)}%`;

const units = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });
export const formatUnits = (value: number) => value > 0 && value < 1e-8 ? '<0.00000001' : units.format(value);
