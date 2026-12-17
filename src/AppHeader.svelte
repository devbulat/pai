<script lang="ts">
  import type { Theme } from './portfolio';

  let { theme, onToggleTheme, onSettings }: {
    theme: Theme;
    onToggleTheme: () => void;
    onSettings: (trigger: HTMLButtonElement) => void;
  } = $props();
  const dark = $derived(theme === 'dark');
</script>

<header>
  <div class="brand-lockup">
    <div class="brand"><span class="mark"></span>pai.</div>
    <span class="brand-tagline">keep it balanced</span>
  </div>
  <div class="nav-actions">
    <a href="https://github.com/devbulat/pai" target="_blank" rel="noopener noreferrer"
      aria-label="GitHub repository" title="GitHub repository">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
        <path d="M12 .75a11.25 11.25 0 0 0-3.558 21.923c.563.104.768-.244.768-.543 0-.267-.01-.975-.015-1.914-3.13.68-3.79-1.51-3.79-1.51-.512-1.3-1.25-1.647-1.25-1.647-1.022-.7.078-.686.078-.686 1.13.08 1.725 1.16 1.725 1.16 1.005 1.724 2.637 1.226 3.279.938.102-.73.393-1.227.715-1.51-2.499-.284-5.126-1.25-5.126-5.565 0-1.23.44-2.234 1.16-3.022-.116-.284-.503-1.43.11-2.98 0 0 .945-.302 3.094 1.155a10.8 10.8 0 0 1 5.636 0c2.148-1.457 3.091-1.155 3.091-1.155.615 1.55.228 2.696.112 2.98.722.788 1.158 1.792 1.158 3.022 0 4.327-2.631 5.278-5.138 5.557.404.35.764 1.043.764 2.1 0 1.516-.014 2.738-.014 3.11 0 .302.203.653.774.542A11.25 11.25 0 0 0 12 .75Z" />
      </svg>
    </a>
    <button class="theme-toggle" id="themeToggle" type="button"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'} onclick={onToggleTheme}>
      {#if dark}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
        </svg>
      {:else}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z" />
        </svg>
      {/if}
    </button>
    <button class="settings" id="edit" type="button" onclick={event => onSettings(event.currentTarget)}
      aria-label="Settings" title="Settings">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9.5 3h5l.6 2.3 1.2.7 2.3-.6 2.5 4.3-1.7 1.7v1.3l1.7 1.7-2.5 4.3-2.3-.6-1.2.7-.6 2.2h-5l-.6-2.2-1.2-.7-2.3.6-2.5-4.3 1.7-1.7v-1.3L2.9 9.7l2.5-4.3 2.3.6 1.2-.7L9.5 3Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  </div>
</header>

<style>
  header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    height: 65px;
  }

  .brand-lockup, .brand, .nav-actions {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
  }

  .brand {
    font: 800 30px/1.4 var(--heading-font);
    letter-spacing: -1.5px;
  }

  .mark {
    width: 25px;
    height: 25px;
    border-radius: 50%;
    background: conic-gradient(#3298f6 0 25%, #8d8bfa 25% 55%, #4ac9d4 55%);
  }

  .brand-tagline {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.2;
    white-space: nowrap;
  }

  .nav-actions { gap: 7px; }

  .nav-actions :is(a, button) {
    display: grid;
    place-items: center;
    width: 37px;
    height: 37px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 11px;
    color: var(--muted);
    transition: background .16s, color .16s, transform .12s;
  }

  .nav-actions :is(a, button):hover { background: var(--hover); color: var(--ink); }
  .nav-actions :is(a, button):active { transform: scale(.98); }
  a:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  svg { width: 18px; height: 18px; }
  .settings svg { width: 19px; height: 19px; }

  @media (max-height: 680px) {
    header { height: 53px; }
  }

  @media (max-width: 359px) {
    .brand-lockup { gap: 7px; }
    .brand-tagline { font-size: 9px; }
    .brand { font-size: 25px; gap: 5px; }
    .mark { width: 20px; height: 20px; }
    .nav-actions { gap: 5px; }
    .nav-actions :is(a, button) { width: 32px; height: 32px; }
  }
</style>
