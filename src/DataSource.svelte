<script lang="ts">
  import Dialog, { type DialogState } from './Dialog.svelte';
  import { endpointUrl, fetchPortfolio, positions, refresh, type Snapshot, type Source } from './custom';
  import { formatAmount, percent, type Asset } from './portfolio';

  let { dialog, source, manual, token, remembered, onSave }: {
    dialog: DialogState;
    source?: Source;
    manual: Asset[];
    token: string;
    remembered: boolean;
    onSave: (source?: Source, token?: string, remember?: boolean) => void;
  } = $props();

  let custom = $state(false);
  let endpoint = $state('');
  let secret = $state('');
  let remember = $state(false);
  let auto = $state(true);
  let busy = $state(false);
  let error = $state('');
  let preview = $state<Snapshot>();
  let choices = $state<number[]>([]);
  let keep = $state<string[]>([]);
  let attempt = 0;
  const same = $derived(source && endpoint === source.endpoint ? source : undefined);
  const existing = $derived(same ? positions(same) : manual);
  const missing = $derived(same && preview ? same.snapshot.assets.filter(p => !preview?.assets.some(a => a.id === p.id)) : []);
  const assigned = $derived(choices.filter(i => i >= 0));
  const duplicate = $derived(new Set(assigned).size !== assigned.length);
  const credential = $derived(secret.trim() || (same ? token : ''));

  export function start() {
    attempt++;
    custom = !!source?.enabled;
    endpoint = source?.endpoint ?? '';
    secret = '';
    auto = source?.auto ?? true;
    remember = remembered;
    busy = false;
    reset();
  }

  $effect(() => {
    if (!dialog.open) secret = '';
  });

  function reset() {
    preview = undefined;
    error = '';
    keep = [];
  }

  async function test() {
    const request = ++attempt;
    reset();
    busy = true;
    try {
      const next = await fetchPortfolio(endpoint, credential);
      if (request !== attempt || !dialog.active) return;
      if (same && next.currency === same.snapshot.currency) {
        next.assets = refresh(same, next)?.snapshot.assets.filter(p => next.assets.some(a => a.id === p.id)) ?? next.assets;
      }
      preview = next;
      choices = next.assets.map(p => existing.findIndex(a =>
        same ? a.id === p.id : a.name.trim().toUpperCase() === p.ticker.toUpperCase()));
      keep = missing.map(p => p.id);
    } catch (e) {
      if (request === attempt) error = (e as Error).message;
    } finally {
      if (request === attempt) busy = false;
    }
  }

  function save() {
    if (!custom) {
      if (source) onSave({ ...source, enabled: false });
    } else if (preview) {
      const assets = [...preview.assets];
      const targets = choices.map(i => existing[i]?.target ?? 0);
      for (const p of missing) {
        if (!keep.includes(p.id)) continue;
        assets.push({ id: p.id, ticker: p.ticker, quantity: 0, value: 0 });
        targets.push(existing.find(a => a.id === p.id)!.target);
      }
      onSave({ enabled: true, endpoint: endpointUrl(endpoint), auto, synced: Date.now(),
        displayCurrency: same?.displayCurrency, deposits: same?.deposits,
        snapshot: { ...preview, assets }, targets, retained: keep }, credential, remember);
    } else if (same) {
      onSave({ ...same, enabled: true, auto }, credential, remember);
    }
    secret = '';
    dialog.onClose();
  }
</script>

<Dialog id="sourceSheet" titleId="sourceTitle" title="Data source" {dialog}>
  <div class="body scroll-area">
    <div class="modes">
      {#each ['Manual', 'Custom'] as mode, i}
        <button disabled={busy} aria-pressed={custom === !!i} onclick={() => { custom = !!i; reset(); }}>{mode}</button>
      {/each}
    </div>
    {#if custom}
      <p class="helper">Connect a trusted Pai API v1 adapter. Your manual portfolio stays separate.</p>
      <label>Endpoint URL
        <input type="url" placeholder="https://example.workers.dev" autocomplete="off" autocapitalize="none"
          disabled={busy} bind:value={endpoint} oninput={() => { secret = ''; reset(); }} />
      </label>
      <label>Access token
        <input type="password" autocomplete="off" placeholder={same && token ? 'Using current token' : 'Adapter token'}
          disabled={busy} bind:value={secret} oninput={reset} />
      </label>
      <p class="helper">Use only a read-only adapter token. Never enter broker credentials.</p>
      <label class="option"><input type="checkbox" bind:checked={remember} /> Remember token on this device</label>
      <p class="helper">{remember ? 'Stored unencrypted. All scripts on this origin can read it.' : 'Enter the token again after reloading Pai.'}</p>
      <label class="option"><input type="checkbox" bind:checked={auto} /> Auto-sync on open</label>
      <button class="test" disabled={busy || !credential || !endpoint} onclick={test}>{busy ? 'Connecting…' : 'Test connection'}</button>
      {#if error}<p role="alert">{error}</p>{/if}
      {#if preview}
        <h3>Review positions · {preview.currency}</h3>
        <p class="helper">Check each target before saving. You can edit weights in Settings.</p>
        {#each preview.assets as p, i}
          <div class="item">
            <span>{p.ticker} · {formatAmount(p.value)}<small>{p.id}</small></span>
            {#if same}
              <strong>{percent(existing[choices[i]]?.target ?? 0)}</strong>
            {:else}
              <select aria-label={'Target for ' + p.ticker} bind:value={choices[i]}>
                <option value={-1}>New · 0%</option>
                {#each existing as a, j}
                  <option value={j}>{a.name} · {percent(a.target)}</option>
                {/each}
              </select>
            {/if}
          </div>
        {/each}
        {#if duplicate}<p role="alert">Choose each manual target only once.</p>{/if}
        {#if missing.length}
          <p class="helper">Missing positions will have zero value. Uncheck to remove them and their targets.</p>
          {#each missing as p}
            <label class="option"><input type="checkbox" value={p.id} bind:group={keep} /> Keep {p.ticker}</label>
          {/each}
        {/if}
        {#if !preview.assets.length}<p role="alert">No open positions. Previous data kept.</p>{/if}
        {#if preview.assets.length + keep.length > 20}<p role="alert">Maximum 20 assets.</p>{/if}
      {:else if same}
        <p class="helper">Last sync · {new Date(same.synced).toLocaleString()}</p>
      {/if}
    {:else}
      <p class="helper">Manage values and targets on this device. Switching to Manual pauses sync and keeps your Custom settings.</p>
    {/if}
    {#if source}
      <button class="disconnect" disabled={busy} onclick={() => {
        if (window.confirm('Remove Custom settings, token and cached positions? Your manual portfolio will remain.')) {
          onSave(); secret = ''; dialog.onClose();
        }
      }}>Disconnect and clear Custom data</button>
    {/if}
  </div>
  <button class="primary" id="saveSource" disabled={busy || (custom && (preview ?
    (!preview.assets.length || duplicate || preview.assets.length + keep.length > 20) : (!same || !!secret || !!error)))}
    onclick={save}>Save</button>
</Dialog>

<style>
  .body { flex: 1; overflow: auto; padding: 16px 3px; font-size: 14px; }
  .modes, .option, .item { display: flex; align-items: center; gap: 10px; }
  .item { justify-content: space-between; padding: 12px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
  .modes button, .test, input:not([type=checkbox]), select {
    width: 100%; padding: 13px; background: var(--field); color: inherit;
    border: 1px solid var(--line); border-radius: 13px; font-size: 16px;
  }
  small { display: block; color: var(--muted); margin-top: 4px; }
  select { max-width: 55%; font-size: 14px; }
  button[aria-pressed=true], .test { color: var(--accent-text); border-color: var(--blue-line); }
  label:not(.option), input:not([type=checkbox]) { display: block; margin-top: 10px; }
  input[type=checkbox] { width: 19px; height: 19px; accent-color: var(--action); }
  .option, .test, h3 { margin-top: 18px; }
  p { margin: 10px 0 16px; line-height: 1.45; }
  .disconnect { width: 100%; color: var(--muted); padding: 18px 0; }
</style>
