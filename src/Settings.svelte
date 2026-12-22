<script lang="ts">
  import Dialog, { type DialogState } from './Dialog.svelte';
  import { currencySymbols, type Currency } from './portfolio';

  let { accountCurrency, unavailable, custom, onSource, currency, assetCount, dialog, onCurrency, onEditPortfolio }: {
    custom: boolean;
    unavailable?: Currency;
    accountCurrency?: Currency;
    onSource: (trigger: HTMLElement) => void;
    currency: Currency;
    assetCount: number;
    dialog: DialogState;
    onCurrency: (currency: Currency) => void;
    onEditPortfolio: (trigger: HTMLButtonElement) => void;
  } = $props();

  const currencies = [
    { code: 'EUR', name: 'Euro' },
    { code: 'USD', name: 'US dollar' }
  ] as const;
</script>

<Dialog id="settingsSheet" titleId="settingsTitle" title="Settings" {dialog}>
  <div class="settings-body">
    <section aria-labelledby="currencyTitle">
      <h3 id="currencyTitle">Currency</h3>
      <p class="helper">
        {#if unavailable}
          {unavailable} requires a price in {unavailable} and a quantity for every open position. Try syncing again.
        {:else if custom}
          {accountCurrency} account · {currency === accountCurrency ? 'Using account values.' : 'Using trading prices. Enter deposits manually.'}
        {:else}
          Choose the currency for your portfolio. Amounts stay the same.
        {/if}
      </p>
      <div class="currency-options" role="group" aria-label="Portfolio currency">
        {#each currencies as { code, name }}
          <button type="button" data-currency={code} disabled={code === unavailable} aria-pressed={currency === code} onclick={() => onCurrency(code)}>
            <span class="currency-symbol">{currencySymbols[code]}</span>
            <span>{name}<small>{code}</small></span>
          </button>
        {/each}
      </div>
    </section>
    <section aria-labelledby="portfolioSettingsTitle">
      <h3 id="portfolioSettingsTitle">Portfolio</h3>
      <button class="manage-assets" id="manageAssets" onclick={event => onEditPortfolio(event.currentTarget)}>
        <span class="manage-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 3a9 9 0 1 0 11 11h-11V3Z" />
            <path d="M14 3v7h7a9 9 0 0 0-7-7Z" />
          </svg>
        </span>
        <span class="manage-copy">
          {custom ? 'Edit targets' : 'Edit assets and targets'}
          <small id="settingsAssetCount">
            {assetCount ? `${assetCount} ${assetCount === 1 ? 'asset' : 'assets'}` : 'Add your first asset'}
          </small>
        </span>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    </section>
    <section>
      <h3>Data source</h3>
      <button id="manageSource" class="manage-assets" onclick={event => onSource(event.currentTarget)}>
        <span class="manage-copy">{custom ? 'Custom' : 'Manual'}
          <small>{custom ? 'Manage connection' : 'Connect an external API'}</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </section>
    <p class="footnote">Your settings and portfolio are saved on this device.</p>
  </div>
</Dialog>

<style>
  .settings-body { flex: 1; min-height: 0; overflow: auto; padding-top: 20px; }
  section { margin-bottom: 30px; }
  h3 { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
  .helper { margin-bottom: 14px; font-size: 13px; line-height: 1.5; }
  .currency-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

  .currency-options button, .manage-assets {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px 12px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--field);
    text-align: left;
  }

  .currency-options button {
    font-size: 14px;
    font-weight: 700;
    transition: background-color .24s ease, border-color .24s ease, box-shadow .24s ease, transform .14s ease;
  }

  .currency-options button[aria-pressed="true"] {
    background: var(--blue-tint);
    border-color: var(--action);
    box-shadow: inset 0 0 0 1px var(--action);
  }

  .currency-options button:disabled { opacity: .5; cursor: not-allowed; }
  .currency-options button:active { transform: scale(.98); }
  .currency-options button[aria-pressed="true"] .currency-symbol { transform: scale(1.08); }
  .currency-symbol { font: 700 28px/1.4 var(--heading-font); color: var(--accent-text); transition: transform .24s ease; }
  small { display: block; color: var(--muted); font-size: 11px; font-weight: 400; margin-top: 2px; }
  .manage-assets { width: 100%; padding-inline: 14px; }
  .manage-assets:hover { background: var(--hover); }

  .manage-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 11px;
    background: var(--blue-tint);
    color: var(--accent-text);
  }

  .manage-icon svg { width: 21px; height: 21px; }
  .manage-copy { flex: 1; font-size: 15px; font-weight: 700; }
  .manage-copy small { font-size: 12px; margin-top: 3px; }
  .chevron { flex: none; width: 18px; height: 18px; color: var(--muted); }
  .footnote { color: var(--muted); font-size: 12px; line-height: 1.5; }

  @media (max-height: 600px) {
    .settings-body { padding-top: 12px; }
  }
</style>
