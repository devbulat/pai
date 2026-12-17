<script module lang="ts">
  function isInstalledIOS() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone;
    return ios && (standalone || matchMedia('(display-mode: standalone)').matches);
  }

  export const useNumberPad = typeof window !== 'undefined' && isInstalledIOS();
</script>

<script lang="ts">
  let { onKey }: { onKey: (key: string) => void } = $props();

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'Backspace'];
  const separator = new Intl.NumberFormat().formatToParts(1.1).find(part => part.type === 'decimal')?.value ?? '.';
</script>

<div class="keypad" role="group" aria-label="Number pad">
  {#each keys as key}
    <button type="button" aria-label={key === 'Backspace' ? 'Delete digit' : key === '.' ? 'Decimal separator' : key}
      onpointerdown={event => event.preventDefault()} onclick={() => onKey(key)}>
      {key === 'Backspace' ? '⌫' : key === '.' ? separator : key}
    </button>
  {/each}
</div>

<style>
  .keypad {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    margin-top: 8px;
  }

  button {
    min-height: 44px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--field);
    font: 700 23px/1 var(--heading-font);
    touch-action: manipulation;
  }

  button:active { background: var(--hover); }

  @media (max-height: 460px) and (orientation: landscape) {
    .keypad { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  }
</style>
