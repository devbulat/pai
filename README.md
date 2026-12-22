<img src="public/icons/icon.svg" width="80" height="80" alt="Pai logo">

# Pai — portfolio allocation calculator

Pai is a local-first portfolio calculator built with Svelte and Vite. It plans purchases that bring your portfolio closer to its target weights using new funds.

## Portfolio data sources

**Manual** is the default. Enter your holdings and target weights on this device. After buying through your broker, choose **Update portfolio** to record the purchases.

**Custom** reads a snapshot from your own HTTPS adapter. Open **Settings → Data source → Custom**, enter the endpoint and a read-only adapter token, then select **Test connection**. Review the positions, match any existing targets and select **Save**. Set the target weights in Pai to a total of 100%.

With auto-sync enabled, Pai refreshes on launch when a token is available. The last snapshot stays available offline. The purchase plan shows estimated units when a price is available. **Done** closes the plan. The next sync picks up actual purchases. You can return to Manual at any time.

### Currency in Custom mode

Choose **Settings → Currency** after syncing. For example, if your account uses USD and every holding trades in EUR, select EUR to value each position at quantity × EUR price. Pai can switch offline using the last snapshot. USD uses the broker's position values. A unit price marked ≈ is derived from position value divided by quantity.

Cash only prefills the deposit in the account currency. Otherwise Pai remembers the last amount entered for each currency on this device. If any open holding lacks the required quote or quantity, Pai uses the account currency and explains why. No external exchange rate is applied.

### Adapter contract

Pai sends `GET /v1/portfolio` with `Authorization: Bearer <adapter-token>`. Allow CORS preflight and GET from the Pai origin, including the Authorization header. Return JSON in the following format with a fresh ISO 8601 timestamp.

```json
{
  "version": 1,
  "currency": "EUR",
  "updatedAt": "2026-06-15T10:30:00Z",
  "cash": 1000,
  "assets": [
    { "id": "fund-1", "ticker": "FUND", "value": 7000, "quantity": 50, "price": 140 }
  ]
}
```

Return the complete list of up to 20 positions. Each needs a stable unique `id`, a `ticker` and a nonnegative `value`. Cash and position values use the account currency (EUR or USD). An optional `priceCurrency` identifies a quote in the other currency. Optional `cash` prefills the deposit. Optional `quantity` and `price` describe the holding. An empty list cannot replace a saved portfolio. See the [full Pai Portfolio API v1 contract](docs/custom-api.md).

### Example source · Trading 212

A personal adapter can read the [Trading 212 API](https://docs.trading212.com/) and map each position to a Pai asset. This server-side example assumes the wallet uses the portfolio currency.

```js
function toAsset({ instrument, quantity, currentPrice, walletImpact }, nativeQuotes = false) {
  return {
    id: instrument.ticker,
    ticker: instrument.ticker,
    value: walletImpact.currentValue,
    quantity,
    ...(currentPrice > 0 && ['EUR', 'USD'].includes(instrument.currency)
      && (nativeQuotes || instrument.currency === walletImpact.currency)
      ? { price: currentPrice, priceCurrency: instrument.currency } : {})
  };
}
```

Enable `nativeQuotes` only for clients advertising the [currency extension](docs/custom-api.md#native-quotes). Keep broker keys on the server. Enter only the adapter token in Pai. Remembering it stores it unencrypted on this origin. Check the [broker’s API terms](https://www.trading212.com/legal-documentation/API-Terms_EN.pdf) before use or distribution.

## Run locally

Use Node.js 22.18 or later.

```bash
npm ci
npm run dev
```

Open the Vite URL ending in `/pai/`. To try the production PWA locally, run `npm run build` and then `npm run preview`. The preview uses the same `/pai/` base path as GitHub Pages.

## Where to make changes

| Area | Files |
| --- | --- |
| Portfolio state and screen flow | `src/App.svelte` |
| Screens and their styles | `src/Portfolio.svelte`, `src/PortfolioEditor.svelte`, `src/AssetEditor.svelte`, `src/Deposit.svelte`, `src/Settings.svelte` |
| Focus, mobile viewport and numeric editing | `src/Dialog.svelte`, `src/App.svelte`, `src/AmountField.svelte` |
| Calculations and data | `src/numbers.ts`, `src/portfolio.ts`, `src/storage.ts` |
| Global theme and shared styles | `src/theme.css` |
| Offline cache and update prompt | `scripts/sw.js`, `scripts/build-service-worker.mjs`, `src/PwaStatus.svelte` |

## Portfolio behavior

- Values use integer cents and target weights use hundredths of a percent. The allocation uses exact BigInt arithmetic and buys always sum to the deposit.
- Numeric inputs accept at most two decimals, including pasted amounts such as `1,234.56` and `1 234,56`. Values already in storage are rounded on load.
- Select Update on the home screen, enter an amount and select Continue to see which assets to buy through your broker. Assets with zero suggested purchases are omitted. Go Back to adjust the amount or select Update portfolio to record the purchases in Pai. Closing either step keeps existing asset values and remembers the entered deposit. A zero deposit cannot advance, and purchases that exceed the per-asset value limit cannot be recorded.
- Editing the portfolio uses a draft. A nonempty portfolio needs targets totaling 100%, and can have up to 20 assets. Removing every asset returns to the welcome screen.
- In Manual mode, switching EUR and USD changes labels and presets while keeping numerical values. Existing portfolios without a currency default to EUR.

## Storage and offline use

Portfolio and theme data live in this browser profile and origin, under `pai-v1` and `pai-theme` in localStorage. Existing data is loaded at the same origin. Clearing site data or changing the domain can make the saved portfolio unavailable.

Open Pai online once and wait for “Pai is ready to use offline”. The production build generates a service worker that caches the app, fonts and icons. It works on HTTPS and localhost. Install Pai using the browser’s Install app or Add to Home Screen option. When a new release is ready, press Update after finishing any open edits. An update replaces the app’s offline files and keeps the local portfolio.

## Verify

```bash
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

On Linux, Playwright may require system libraries. Use `npx playwright install --with-deps chromium` where you can install them. The browser suite serves `dist` at `/pai/` and checks portfolio workflows, exact input, persistence, installability, offline startup and updates. Check the real on-screen keyboard on iOS and Android when changing input or dialog code.

## Deploy to GitHub Pages

For a public repository named `pai`, GitHub Pages provides `https://<owner>.github.io/pai/` with HTTPS. Select **GitHub Actions** under **Settings → Pages → Build and deployment → Source**. The [Pages workflow](.github/workflows/pages.yml) runs the checks, builds `dist` and deploys it from `main`.

If the repository uses a different name, set `base` in `vite.config.ts` and the test server path in `tests/browser.cjs` to the new path. After the first deployment, check installation and offline reload at the public URL.
