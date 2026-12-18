# Pai — portfolio allocation calculator

Pai is a local-first portfolio calculator built with Svelte and Vite. It plans purchases that bring your portfolio closer to its target weights using new funds.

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
- Switching EUR and USD changes labels and presets while keeping numerical values. Existing portfolios without a currency default to EUR.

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

## Custom data source

Connect a read-only external portfolio via [Pai Portfolio API v1](docs/custom-api.md). Manual remains the default. No broker adapter is bundled.
