<script lang="ts">
  import { tick } from 'svelte';
  import Dialog, { type DialogState } from './Dialog.svelte';
  import type { AssetEdit } from './AssetEditor.svelte';
  import { sumMinor } from './numbers';
  import { MAX_ASSETS, percent, TARGET_TOTAL, type Asset } from './portfolio';

  let { custom, dialog, onEdit, onSave }: {
    custom: boolean;
    dialog: DialogState;
    onEdit: (edit: AssetEdit, trigger: HTMLElement) => void;
    onSave: (assets: Asset[]) => void;
  } = $props();

  let draft = $state<Asset[]>([]);
  let goals: HTMLDivElement;
  let addButton = $state<HTMLButtonElement>()!;
  const total = $derived(sumMinor(draft.map(asset => asset.target)));
  const validTargets = $derived(draft.length === 0 || total === TARGET_TOTAL);
  const canSave = $derived(validTargets && draft.every(asset => asset.name.trim()));
  const atLimit = $derived(draft.length >= MAX_ASSETS);

  export function start(assets: Asset[]) {
    draft = assets.map(asset => ({ ...asset }));
  }

  export function addAsset() {
    if (atLimit) return;
    draft.push({ name: '', target: draft.length ? 0 : 100, value: 0 });
    editName(draft.length - 1, addButton);
  }

  function editName(index: number, trigger: HTMLElement) {
    onEdit({ kind: 'name', name: draft[index].name, save: name => { draft[index].name = name; } }, trigger);
  }

  function editTarget(index: number, trigger: HTMLElement) {
    const asset = draft[index];
    onEdit({
      kind: 'target',
      name: asset.name || 'Asset ' + (index + 1),
      value: asset.target,
      save: target => { asset.target = target; }
    }, trigger);
  }

  async function remove(index: number) {
    draft.splice(index, 1);
    await tick();
    const next = goals.children[Math.min(index, draft.length - 1)]?.querySelector('button.remove');
    (next instanceof HTMLButtonElement ? next : addButton).focus({ preventScroll: true });
  }

  function save() {
    if (!canSave || !dialog.active) return;
    onSave(draft.map(asset => ({ ...asset, name: asset.name.trim() })));
    dialog.onClose();
  }
</script>

<Dialog id="setup" titleId="setupTitle" title={custom ? 'Edit targets' : 'Edit assets and targets'} {dialog}>
  <p class="helper intro">{custom ? 'Set target weights for imported assets.' : 'Set assets and target weights.'}</p>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard-accessible.) -->
  <div class="setup-body scroll-area" tabindex="0" role="region" aria-label="Portfolio settings">
    <div class="setup-labels"><span>Asset</span><span>Target</span><span></span></div>
    <div id="goals" bind:this={goals}>
      {#each draft as asset, index}
        <div class="goal-row">
          {#if custom}<span class="goal-name">{asset.name}</span>{:else}
          <button class="goal-name" class:is-empty={!asset.name} data-name-index={index}
            aria-label={'Edit asset name ' + (index + 1)} onclick={event => editName(index, event.currentTarget)}>
            {asset.name || 'Name this asset'}
          </button>
          {/if}
          <button class="goal-button" data-goal-index={index} aria-label={`Edit target weight ${index + 1}: ${percent(asset.target)}`}
            onclick={event => editTarget(index, event.currentTarget)}>{percent(asset.target)}</button>
          {#if !custom}<button class="remove" data-remove={index} aria-label={'Remove asset ' + (index + 1)} onclick={() => remove(index)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6m4-6v6" />
            </svg>
          </button>{/if}
        </div>
      {/each}
    </div>
    {#if !custom}<button class="text-btn" id="newAsset" bind:this={addButton} disabled={atLimit} onclick={addAsset}>+ Add asset</button>
    <p class="helper asset-limit" id="assetLimit" role="status" hidden={!atLimit}>Maximum {MAX_ASSETS} assets. Remove one to add another.</p>{/if}
  </div>
  <div class="actions">
    <div class="goal-total"><span>Total weight</span><strong class:bad={!validTargets} id="goalTotal">{percent(total / 100)}</strong></div>
    <p class="notice" id="goalError" hidden={validTargets}>Target weights must total 100%.</p>
    <button class="primary" id="saveGoals" disabled={!canSave} onclick={save}>Save</button>
  </div>
</Dialog>

<style>
  .intro { flex: none; }
  .setup-body { flex: 1; min-height: 0; overflow: auto; }

  .setup-labels, .goal-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 92px 36px;
    align-items: center;
    gap: 8px;
  }

  .setup-labels {
    position: sticky;
    top: 0;
    z-index: 1;
    margin-bottom: 6px;
    padding: 6px 9px;
    background: var(--paper);
    color: var(--muted);
    font-size: 13px;
  }

  .setup-labels span { padding-left: 6px; }
  .goal-row {
    margin-bottom: 8px;
    padding: 8px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--field);
  }

  .goal-name, .goal-button {
    min-width: 0;
    width: 100%;
    height: 44px;
    padding: 8px 6px;
    border-radius: 11px;
    text-align: left;
  }

  .goal-name { overflow: hidden; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
  .goal-button { font-family: var(--heading-font); font-weight: 700; transition: background .16s; }
  .goal-name.is-empty { color: var(--muted); }
  .goal-name:hover, .goal-button:hover { background: var(--hover); }
  .goal-name:focus-visible, .goal-button:focus-visible { outline-offset: 1px; }

  .remove {
    display: grid;
    place-items: center;
    width: 36px;
    height: 40px;
    padding: 0;
    border-radius: 10px;
    color: var(--muted);
  }

  .remove:hover { background: var(--under-bg); color: var(--under-text); }
  .remove svg { width: 20px; height: 20px; }
  .text-btn { padding: 9px 0; color: var(--accent-text); font-size: 15px; font-weight: 650; }
  .asset-limit { margin: 4px 0 12px; font-size: 12px; }
  .actions { flex: none; margin-top: auto; padding-top: 12px; }
  .goal-total { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; color: var(--muted); font-size: 14px; }
  strong { color: var(--accent-text); }
  strong.bad, .notice { color: var(--under-text); }
  .notice { margin-bottom: 8px; font-size: 13px; }
</style>
