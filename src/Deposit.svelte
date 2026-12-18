<script lang="ts">
  import { flushSync } from 'svelte';
  import AmountField from './AmountField.svelte';
  import Dialog, { type DialogState } from './Dialog.svelte';
  import { allocateCents, decimal, MAX_AMOUNT, sumMinor, toMinor } from './numbers';
  import { assetColor, formatUnits, formatAmount, formatInteger, percent, type Asset } from './portfolio';

  let { custom, cash, stale, assets, symbol, dialog, onRemember, onApply }: {
    custom: boolean;
    stale: boolean;
    cash?: number;
    assets: Asset[];
    symbol: string;
    dialog: DialogState;
    onRemember: (amount: number) => void;
    onApply: (valuesInCents: number[]) => void;
  } = $props();

  let field = $state<ReturnType<typeof AmountField>>();
  let result = $state<HTMLDivElement>();
  let raw = $state('');
  let reviewing = $state(false);
  const amount = $derived(decimal(raw));
  const purchases = $derived(allocateCents(assets, amount));
  const values = $derived(assets.map((asset, index) => toMinor(asset.value) + purchases[index]));
  const final = $derived(sumMinor(assets.map(asset => asset.value)) + toMinor(amount));
  const weights = $derived(values.map(value => final ? value / final * 100 : 0));
  const exceedsLimit = $derived(values.some(value => value > toMinor(MAX_AMOUNT)));
  const canApply = $derived(assets.length > 0 && amount > 0 && !exceedsLimit);

  const presets = [250, 500, 1000, 2000];

  export function reset(lastAmount: number) {
    raw = lastAmount.toFixed(2);
    reviewing = false;
  }

  function selectPreset(preset: number) {
    flushSync(() => { raw = preset.toFixed(2); });
    onRemember(preset);
    field?.focus();
  }

  function review(event: SubmitEvent) {
    event.preventDefault();
    if (!dialog.active || reviewing || !amount) return;
    flushSync(() => { reviewing = true; });
    result?.focus({ preventScroll: true });
  }

  function back() {
    flushSync(() => { reviewing = false; });
    field?.focus();
  }

  function confirm() {
    if (dialog.active && reviewing && canApply) onApply(values);
  }
</script>

<Dialog id="depositSheet" titleId="depositTitle" title={reviewing ? 'Purchase plan' : 'Add funds'} {dialog}>
  {#if !reviewing}
    <form class="step" onsubmit={review}>
      <AmountField id="depositNumber" label="Deposit amount" max={MAX_AMOUNT} prefix={symbol} prefixId="depositPrefix"
        bind:this={field} bind:value={raw} onChange={onRemember} />
      {#if custom && cash !== undefined}<p class="review-copy">Available to invest · {symbol}{formatAmount(cash)}</p>{/if}
      {#if stale}<p class="review-copy" role="status">Using saved positions. Check values before buying.</p>{/if}
      <div class="quick" id="quick">
        {#each presets as preset}
          <button type="button" data-value={preset} class:active={amount === preset} onclick={() => selectPreset(preset)}>
            {symbol}{formatInteger(preset)}
          </button>
        {/each}
      </div>
      <div class="actions">
        <button class="primary" id="depositNext" type="submit" disabled={!amount}>Continue</button>
      </div>
    </form>
  {:else}
    <div class="step">
      <div class="review-total"><span>Deposit amount</span><strong>{symbol}{formatAmount(amount)}</strong></div>
      <p class="review-copy" id="depositInstructions">
        Buy these amounts through your broker to keep your portfolio close to its target weights.
      </p>
      {#if exceedsLimit}
        <p class="review-copy result-note" role="status">
          Reduce the deposit. An asset would exceed the maximum value of {symbol}{formatAmount(MAX_AMOUNT)}.
        </p>
      {/if}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard-accessible.) -->
      <div class="scroll-area" id="result" bind:this={result} tabindex="0" role="region"
        aria-label="Suggested purchases" aria-describedby="depositInstructions">
        <div class="result-head"><span>Asset</span><span>Buy</span></div>
        {#each assets as asset, index}
          {#if purchases[index] > 0}
            <div class="buy-row">
              <div class="buy-name">
                <span class="dot" style:background={assetColor(index)}></span>
                <div>{asset.name}<small>After: {percent(weights[index])} / target {percent(asset.target)}</small></div>
              </div>
              <span class="buy-value">+{symbol}{formatAmount(purchases[index] / 100)}
                {#if asset.price}<small>≈ {formatUnits(purchases[index] / 100 / asset.price)} units</small>{/if}
              </span>
            </div>
          {/if}
        {/each}
      </div>
      <div class="actions review-actions">
        <button class="primary" id="done" type="button" disabled={!canApply || !dialog.active} onclick={confirm}>
          {custom ? 'Done' : 'Update portfolio'}
        </button>
        <button class="back" type="button" onclick={back}>Back</button>
      </div>
    </div>
  {/if}
</Dialog>

<style>
  .step { display: flex; flex: 1; min-height: 0; flex-direction: column; }
  form.step { overflow: auto; overscroll-behavior: contain; }
  .quick { display: flex; flex: none; gap: 6px; margin-bottom: 12px; }

  .quick button {
    flex: 1;
    padding: 7px 4px;
    border: 1px solid transparent;
    border-radius: 18px;
    background: var(--field);
    color: var(--muted);
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    transition: background .16s, color .16s, transform .12s;
  }

  .quick button.active { border-color: var(--blue-line); background: var(--blue-tint); color: var(--accent-text); }
  .quick button:active { transform: scale(.98); }

  .review-total {
    display: flex;
    flex: none;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin: 8px 0 12px;
    color: var(--muted);
    font-size: 14px;
  }

  .review-total strong { color: var(--ink); font-size: 20px; overflow-wrap: anywhere; }
  .review-copy { flex: none; margin-bottom: 12px; color: var(--muted); font-size: 13px; }
  .result-note { color: var(--under-text); }

  #result {
    flex: 0 1 auto;
    min-height: 0;
    overflow: auto;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 13px;
    background: var(--field);
    scrollbar-width: thin;
    scrollbar-gutter: stable;
  }

  .result-head, .buy-row { display: flex; justify-content: space-between; }
  .result-head {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 9px 0 4px;
    background: var(--field);
    color: var(--muted);
    font-size: 12px;
  }

  .buy-row { align-items: center; gap: 8px; min-height: 43px; padding: 7px 0; border-bottom: 1px solid var(--line); }
  .buy-row:last-child { border-bottom: 0; }
  .buy-name { display: flex; align-items: flex-start; gap: 8px; min-width: 0; font-size: 14px; font-weight: 650; }
  .buy-name div { min-width: 0; overflow-wrap: anywhere; }
  .buy-name small { display: block; margin-top: 1px; color: var(--muted); font-size: 11px; font-weight: 400; }
  .dot { flex: none; width: 10px; height: 10px; margin-top: 4px; border-radius: 50%; }
  .buy-value small { display: block; font-size: 12px; color: var(--muted); text-align: right; font-weight: 400; white-space: normal; overflow-wrap: anywhere; }
  .buy-value { color: var(--accent-text); font-size: 16px; font-weight: 700; white-space: nowrap; }
  .actions { flex: none; margin-top: auto; padding-top: 12px; }
  .review-actions { display: grid; gap: 8px; }
  .primary { height: 48px; }
  .back {
    width: 100%;
    min-height: 44px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--field);
    font-weight: 700;
  }
  .back:hover { background: var(--hover); }
</style>
