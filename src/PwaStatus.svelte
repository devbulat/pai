<script lang="ts">
  import { onMount } from 'svelte';

  let message = $state('');
  let waitingWorker = $state<ServiceWorker>();
  let applyingUpdate = $state(false);
  let hideTimer: ReturnType<typeof setTimeout>;

  function announce(text: string, worker?: ServiceWorker) {
    clearTimeout(hideTimer);
    message = text;
    waitingWorker = worker;
    if (!worker) hideTimer = setTimeout(() => { message = ''; }, 6000);
  }

  function applyUpdate() {
    if (!waitingWorker) return;
    applyingUpdate = true;
    waitingWorker.postMessage({ type: 'APPLY_UPDATE' });
  }

  onMount(() => {
    if (!import.meta.env.PROD) return;
    if (!('serviceWorker' in navigator) || !window.isSecureContext) {
      announce('Offline setup needs HTTPS or localhost. Your portfolio is still saved on this device.');
      return () => clearTimeout(hideTimer);
    }

    const listeners = new AbortController();
    const { signal } = listeners;
    const workers = navigator.serviceWorker;
    workers.addEventListener('controllerchange', () => {
      if (applyingUpdate) window.location.reload();
    }, { signal });

    async function setup() {
      try {
        const registration = await workers.register(import.meta.env.BASE_URL + 'sw.js', { updateViaCache: 'none' });
        if (signal.aborted) return;

        const offerUpdate = (worker: ServiceWorker) => announce('A new version of Pai is ready.', worker);
        function watchInstall(worker: ServiceWorker | null) {
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && workers.controller) offerUpdate(worker);
          }, { signal });
        }

        if (registration.waiting) offerUpdate(registration.waiting);
        watchInstall(registration.installing);
        registration.addEventListener('updatefound', () => watchInstall(registration.installing), { signal });
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {});
        }, { signal });

        if (!workers.controller) {
          await workers.ready;
          if (!signal.aborted && !waitingWorker) announce('Pai is ready to use offline.');
        }
      } catch {
        if (!signal.aborted) announce('Offline setup did not finish. Reopen Pai online to try again.');
      }
    }

    if (document.readyState === 'complete') void setup();
    else window.addEventListener('load', setup, { once: true, signal });

    return () => {
      listeners.abort();
      clearTimeout(hideTimer);
    };
  });
</script>

<div class="status" id="pwaStatus" hidden={!message}>
  <span id="pwaMessage" role="status">{message}</span>
  <button id="applyUpdate" hidden={!waitingWorker} disabled={applyingUpdate} onclick={applyUpdate}>Update</button>
  <button class="close" id="dismissPwa" aria-label="Dismiss notification" onclick={() => { message = ''; }}>×</button>
</div>

<style>
  .status {
    display: flex;
    flex: none;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
    padding: 12px 14px;
    border: 1px solid var(--blue-line);
    border-radius: 12px;
    background: var(--panel);
    font-size: 14px;
  }

  span { flex: 1; }
  #applyUpdate { padding: 6px; color: var(--accent-text); font-weight: 700; }

  .close {
    display: grid;
    flex: none;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 50%;
    color: var(--muted);
    font-size: 23px;
    line-height: 1;
  }

  .close:hover { background: var(--hover); }
</style>
