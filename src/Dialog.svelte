<script module lang="ts">
  export type DialogState = {
    open: boolean;
    active: boolean;
    trigger?: HTMLElement;
    onClose: () => void;
  };
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';

  let { id, title, titleId, dialog, children, editor = false }: {
    id: string;
    title: string;
    titleId: string;
    dialog: DialogState;
    children: Snippet;
    editor?: boolean;
  } = $props();

  let sheet = $state<HTMLElement>();
  const opened = $derived(dialog.open);
  let closing = $state(false);
  let wasOpen = false;
  let returnFocus: HTMLElement | undefined;
  const exitDuration = 180;

  function focus(element: HTMLElement) {
    element.focus({ preventScroll: true });
    if (element instanceof HTMLInputElement) {
      const end = element.value.length;
      element.setSelectionRange(end, end);
    }
  }

  $effect.pre(() => {
    if (opened === wasOpen) return;
    closing = !opened && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    wasOpen = opened;
  });

  $effect(() => {
    if (opened && sheet) {
      returnFocus = untrack(() => dialog.trigger);
      focus(sheet.querySelector<HTMLElement>('[data-dialog-focus]') ?? sheet);
      return;
    }

    const restore = () => {
      if (returnFocus?.isConnected && !returnFocus.closest('[inert]')) focus(returnFocus);
      returnFocus = undefined;
    };

    if (!closing) {
      restore();
      return;
    }

    const timer = setTimeout(() => {
      closing = false;
      restore();
    }, exitDuration);
    return () => clearTimeout(timer);
  });

  function handleKey(event: KeyboardEvent) {
    if (!sheet || !dialog.active || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.onClose();
    } else if (event.key === 'Tab') {
      const items = [...sheet.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]')];
      const target = event.shiftKey ? items.at(-1) : items[0];
      const boundary = event.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === boundary || !items.includes(document.activeElement as HTMLElement)) {
        event.preventDefault();
        target?.focus();
      }
    }
  }
</script>

<svelte:window onkeydown={handleKey} />

<div class="overlay" class:closing class:editor {id} hidden={!dialog.open && !closing} inert={!dialog.active}
  role="presentation" onclick={event => {
    if (dialog.active && event.target === event.currentTarget) dialog.onClose();
  }}>
  <div class="sheet" role="dialog" aria-modal={dialog.active ? 'true' : undefined} aria-labelledby={titleId}
    tabindex="-1" bind:this={sheet}>
    <header>
      <h2 id={titleId}>{title}</h2>
      <button class="close" type="button" data-close={id} aria-label="Close" onclick={dialog.onClose}>×</button>
    </header>
    {@render children()}
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 3;
    display: grid;
    place-items: start center;
    overflow: hidden;
    background: var(--overlay);
    backdrop-filter: blur(5px);
  }

  .overlay[inert]:not(.closing) { visibility: hidden; }
  .editor { z-index: 4; }

  .sheet {
    display: flex;
    flex-direction: column;
    width: min(100%, 480px);
    height: var(--visual-height, 100dvh);
    margin-top: var(--visual-top, 0px);
    min-height: 0;
    overflow: hidden;
    padding: calc(env(safe-area-inset-top, 0px) + 16px) 20px max(16px, env(safe-area-inset-bottom));
    border-inline: 1px solid var(--line);
    background: var(--paper);
    box-shadow: 0 18px 55px var(--shadow);
  }

  .sheet:focus { outline: none; }
  header { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
  h2 { font-size: 21px; letter-spacing: -.6px; }

  .close {
    flex: none;
    width: 34px;
    height: 34px;
    border: 1px solid var(--line);
    border-radius: 50%;
    color: var(--muted);
    font-size: 23px;
    line-height: 1;
  }

  .close:hover { background: var(--hover); }
  .overlay:not([hidden]) { animation: overlay-in .23s ease-out both; }
  .overlay:not([hidden]) .sheet { animation: sheet-in .28s cubic-bezier(.17,.8,.32,1) both; }
  .overlay.closing { animation: overlay-out .18s ease-in both; pointer-events: none; }
  .overlay.closing .sheet { animation: sheet-out .18s ease-in both; }

  @keyframes overlay-in { from { background: transparent; backdrop-filter: blur(0); } }
  @keyframes overlay-out { to { background: transparent; backdrop-filter: blur(0); } }
  @keyframes sheet-in { from { opacity: 0; transform: translateY(16px) scale(.97); } }
  @keyframes sheet-out { to { opacity: 0; transform: translateY(13px) scale(.98); } }

  :global(.keyboard-open) .overlay { background: var(--paper); backdrop-filter: none; animation: none; }
  :global(.keyboard-open) .sheet { padding-bottom: 12px; }

  @media (max-width: 599px) {
    .overlay:not([hidden]) { background: var(--paper); backdrop-filter: none; animation: none; }
    .sheet { border: 0; }
    .overlay:not([hidden]) .sheet { animation-name: mobile-sheet-in; }
    .overlay.closing .sheet { animation-name: mobile-sheet-out; }
  }

  @keyframes mobile-sheet-in { from { transform: translateY(100%); } }
  @keyframes mobile-sheet-out { to { transform: translateY(100%); } }
</style>
