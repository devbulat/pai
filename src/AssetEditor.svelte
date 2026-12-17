<script module lang="ts">
  export type AssetEdit =
    | { kind: 'name'; name: string; save: (name: string) => void }
    | { kind: 'value' | 'target'; name: string; value: number; save: (value: number) => void };
</script>

<script lang="ts">
  import Dialog, { type DialogState } from './Dialog.svelte';
  import AmountField from './AmountField.svelte';
  import NumberPad, { useNumberPad } from './NumberPad.svelte';
  import { decimal, MAX_AMOUNT } from './numbers';

  let { edit, nameDialog, numberDialog, symbol }: {
    edit: AssetEdit | undefined;
    nameDialog: DialogState;
    numberDialog: DialogState;
    symbol: string;
  } = $props();

  let name = $derived(edit?.name ?? '');
  let field = $state<ReturnType<typeof AmountField>>();
  let amount = $derived(edit && edit.kind !== 'name' ? edit.value.toFixed(2) : '');
  const isTarget = $derived(edit?.kind === 'target');
  const numberTitle = $derived(isTarget ? 'Target weight' : 'Asset value');

  function saveName(event: SubmitEvent) {
    event.preventDefault();
    if (nameDialog.active && edit?.kind === 'name' && name.trim()) {
      edit.save(name.trim());
      nameDialog.onClose();
    }
  }

  function saveNumber(event: SubmitEvent) {
    event.preventDefault();
    if (numberDialog.active && edit && edit.kind !== 'name') {
      edit.save(decimal(amount));
      numberDialog.onClose();
    }
  }
</script>

<Dialog id="numberSheet" titleId="numberTitle" title={numberTitle} dialog={numberDialog} editor>
  <form onsubmit={saveNumber}>
    <div class="number-context" id="numberContext">{edit?.name}</div>
    <AmountField id="editNumber" label={numberTitle} max={isTarget ? 100 : MAX_AMOUNT}
      prefix={isTarget ? '' : symbol} suffix={isTarget ? '%' : ''} prefixId="numberPrefix" suffixId="numberSuffix"
      bind:this={field} bind:value={amount} extraSpacing />
    <div class="actions">
      <button class="primary" id="saveNumber" type="submit">Save</button>
      {#if useNumberPad}
        <NumberPad onKey={key => field?.pressKey(key)} />
      {/if}
    </div>
  </form>
</Dialog>

<Dialog id="nameSheet" titleId="nameTitle" title="Asset name" dialog={nameDialog} editor>
  <form onsubmit={saveName}>
    <label class="name-editor" for="editName">
      <span class="helper">Give this asset a name.</span>
      <input class="name-input" id="editName" type="text" maxlength="45" autocomplete="off"
        enterkeyhint="done" placeholder="Asset name" data-dialog-focus bind:value={name}>
    </label>
    <div class="actions"><button class="primary" id="saveName" type="submit" disabled={!name.trim()}>Save</button></div>
  </form>
</Dialog>

<style>
  form { display: flex; flex: 1; min-height: 0; flex-direction: column; overflow: auto; overscroll-behavior: contain; }
  .actions { flex: none; margin-top: auto; padding-top: 12px; }
  #saveNumber { height: 48px; }
  .number-context { margin-top: 8px; color: var(--muted); font-size: 14px; text-align: center; overflow-wrap: anywhere; }
  .name-editor { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; min-width: 0; }
  .name-editor .helper { margin: 0; }

  .name-input {
    width: 100%;
    min-width: 0;
    padding: 16px 12px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--field);
    font: 700 28px/1.4 var(--heading-font);
  }

  .name-input::placeholder { color: var(--muted); }
</style>
