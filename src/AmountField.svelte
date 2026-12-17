<script lang="ts">
  import { decimal } from './numbers';
  import { useNumberPad } from './NumberPad.svelte';

  let { id, label, value = $bindable(), max, prefix = '', suffix = '', prefixId, suffixId, extraSpacing = false, onChange }: {
    id: string;
    label: string;
    value: string;
    max: number;
    prefix?: string;
    suffix?: string;
    prefixId?: string;
    suffixId?: string;
    extraSpacing?: boolean;
    onChange?: (amount: number) => void;
  } = $props();

  let input: HTMLInputElement;
  // Start with a new amount unless the user taps the field to place the caret.
  let replaceOnKey = false;
  const formatted = $derived(format(value));

  function format(raw: string) {
    if (!raw) return '';
    const [whole, fraction] = raw.split('.');
    const grouped = (whole || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return fraction === undefined ? grouped : grouped + '.' + fraction;
  }

  export function focus() {
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
    replaceOnKey = useNumberPad;
  }

  export function pressKey(key: string) {
    let start = replaceOnKey ? 0 : input.selectionStart ?? input.value.length;
    const end = replaceOnKey ? input.value.length : input.selectionEnd ?? start;
    const deleting = key === 'Backspace';

    if (deleting && start === end && start > 0) {
      start -= input.value[start - 1] === ',' && start > 1 ? 2 : 1;
    }
    if (key === '.' && (input.value.slice(0, start) + input.value.slice(end)).includes('.')) return;

    input.setRangeText(deleting ? '' : key, start, end, 'end');
    readInput();
  }

  function readInput() {
    replaceOnKey = false;
    const original = input.value;
    const position = input.selectionStart ?? original.length;
    const digitsBefore = original.slice(0, position).replace(/[^0-9.]/g, '').length;
    const [whole, ...fractions] = original.replace(/[^0-9.]/g, '').split('.');
    let raw = whole.replace(/^0+(?=\d)/, '');
    if (fractions.length) raw = (raw || '0') + '.' + fractions.join('').slice(0, 2);
    const exceedsMax = Number(raw) > max;
    if (exceedsMax) raw = String(max);

    const display = format(raw);
    let cursor = 0;
    let digits = 0;
    while (cursor < display.length && digits < digitsBefore) {
      if (display[cursor] !== ',') digits++;
      cursor++;
    }
    if (position === original.length || exceedsMax) cursor = display.length;

    input.value = display;
    input.setSelectionRange(cursor, cursor);
    value = raw;
    onChange?.(decimal(raw));
  }

  function paste(event: ClipboardEvent) {
    if (!event.clipboardData) return;
    event.preventDefault();
    let text = event.clipboardData.getData('text').replace(/[^0-9.,]/g, '');
    // Accept both 1,234.56 and 1 234,56.
    if (!text.includes('.') && /^\d{1,3}(,\d{3})+$/.test(text)) {
      text = text.replace(/,/g, '');
    } else {
      const separator = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
      if (separator >= 0) {
        text = text.slice(0, separator).replace(/[.,]/g, '') + '.' + text.slice(separator + 1).replace(/[.,]/g, '');
      }
    }
    const start = replaceOnKey ? 0 : input.selectionStart ?? 0;
    const end = replaceOnKey ? input.value.length : input.selectionEnd ?? start;
    input.setRangeText(text, start, end, 'end');
    readInput();
  }

  function beforeInput(event: InputEvent) {
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    const text = event.inputType === 'insertText' ? event.data : null;
    if (text === ',' || (replaceOnKey && text && /^[0-9.]$/.test(text))) {
      event.preventDefault();
      pressKey(text === ',' ? '.' : text);
    } else if (event.inputType === 'deleteContentBackward' && start === end && input.value[start - 1] === ',') {
      input.setSelectionRange(start - 1, start - 1);
    }
  }
</script>

<label class="number-display" class:long-number={formatted.length > 9} class:extra-spacing={extraSpacing}>
  <span class="currency-symbol" id={prefixId} aria-hidden="true">{prefix}</span>
  <span class="amount-input-wrap">
    <span class="amount-mirror" aria-hidden="true">{formatted || '0'}</span>
    <input class="amount-input" {id} bind:this={input} type="text" inputmode={useNumberPad ? 'none' : 'decimal'}
      enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
      aria-label={label} placeholder="0" data-dialog-focus
      value={formatted} oninput={readInput} onbeforeinput={beforeInput} onpaste={paste}
      onfocus={() => { replaceOnKey = useNumberPad; }} onclick={() => { replaceOnKey = false; }}
      onkeydown={event => { if (event.key.startsWith('Arrow')) replaceOnKey = false; }}
      onblur={() => { if (!useNumberPad) value = decimal(value).toFixed(2); }}>
  </span>
  <span class="currency-symbol" id={suffixId} aria-hidden="true">{suffix}</span>
</label>

<style>
  .number-display {
    display: flex;
    flex: none;
    align-items: baseline;
    justify-content: center;
    gap: 1px;
    min-width: 0;
    max-width: 100%;
    padding: 16px 0 20px;
    font: 700 clamp(38px, 11vw, 58px)/1.18 var(--heading-font);
    font-variant-numeric: tabular-nums;
    letter-spacing: -2.6px;
    white-space: nowrap;
    text-align: center;
    cursor: text;
  }

  .extra-spacing { padding: 20px 0 24px; }
  .long-number { font-size: clamp(18px, 5.5vw, 28px); letter-spacing: -1px; }
  .currency-symbol { font-size: .78em; color: var(--muted); letter-spacing: -.8px; }
  .currency-symbol:empty { display: none; }

  /* The mirror sizes the native input without replacing its caret or keyboard. */
  .amount-input-wrap {
    position: relative;
    display: inline-grid;
    align-items: center;
    min-width: 0;
    max-width: 100%;
    padding-right: 3px;
  }

  .amount-mirror { visibility: hidden; white-space: pre; pointer-events: none; }

  .amount-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    margin: 0;
    padding: 0 1px 0 0;
    border: 0;
    border-radius: 0;
    appearance: none;
    background: transparent;
    font: inherit;
    font-variant-numeric: inherit;
    letter-spacing: inherit;
    caret-color: var(--ink);
    text-align: left;
    outline: none;
  }

  .amount-input::placeholder { color: var(--muted); }
  .amount-input:focus-visible { outline: none; }

  @media (max-height: 740px) {
    .number-display { padding: 8px 0 12px; font-size: 43px; }
    .long-number { font-size: clamp(18px, 5.5vw, 26px); }
  }

  :global(.keyboard-open) .number-display { padding: 8px 0 12px; font-size: 43px; }
  :global(.keyboard-open) .long-number { font-size: clamp(18px, 5.5vw, 26px); }
</style>
