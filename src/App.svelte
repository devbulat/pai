<script lang="ts">
  import { flushSync, onMount } from 'svelte';
  import AppHeader from './AppHeader.svelte';
  import AssetEditor, { type AssetEdit } from './AssetEditor.svelte';
  import Deposit from './Deposit.svelte';
  import type { DialogState } from './Dialog.svelte';
  import Portfolio from './Portfolio.svelte';
  import PortfolioEditor from './PortfolioEditor.svelte';
  import PwaStatus from './PwaStatus.svelte';
  import Settings from './Settings.svelte';
  import Welcome from './Welcome.svelte';
  import { sumMinor } from './numbers';
  import { currencySymbols, TARGET_TOTAL, type Asset, type Currency, type Theme } from './portfolio';
  import { applyTheme, loadPortfolio, savePortfolio } from './storage';

  type Screen = 'settingsSheet' | 'setup' | 'depositSheet' | 'nameSheet' | 'numberSheet';

  let portfolio = $state(loadPortfolio());
  let theme = $state<Theme>(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  let storageError = $state('');
  let screens = $state<{ id: Screen; trigger: HTMLElement }[]>([]);
  let edit = $state<AssetEdit>();
  let portfolioEditor: ReturnType<typeof PortfolioEditor>;
  let deposit: ReturnType<typeof Deposit>;

  const active = $derived(screens.at(-1)?.id);
  const modalOpen = $derived(!!active);
  const empty = $derived(portfolio.assets.length === 0);
  const targets = $derived(sumMinor(portfolio.assets.map(asset => asset.target)));
  const symbol = $derived(currencySymbols[portfolio.currency]);

  function save() {
    storageError = savePortfolio(portfolio);
  }

  function saveAssets(assets: Asset[]) {
    portfolio.assets = assets;
    save();
  }

  function setCurrency(currency: Currency) {
    portfolio.currency = currency;
    save();
  }

  function setTheme(next: Theme) {
    theme = next;
    applyTheme(next);
  }

  function dialogFor(id: Screen): DialogState {
    const screen = screens.find(screen => screen.id === id);
    return { open: !!screen, active: active === id, trigger: screen?.trigger, onClose: () => close(id) };
  }

  function open(id: Screen, trigger: HTMLElement) {
    // Focus the input during the opening gesture so the iOS keyboard can appear.
    flushSync(() => screens.push({ id, trigger }));
  }

  function close(id: Screen) {
    if (active === id) screens.pop();
  }

  function openPortfolio(trigger: HTMLElement) {
    portfolioEditor.start(portfolio.assets);
    open('setup', trigger);
  }

  function openEditor(selection: AssetEdit, trigger: HTMLElement) {
    edit = selection;
    open(selection.kind === 'name' ? 'nameSheet' : 'numberSheet', trigger);
  }

  function editName(index: number, trigger: HTMLElement) {
    const asset = portfolio.assets[index];
    openEditor({ kind: 'name', name: asset.name, save: name => { asset.name = name; save(); } }, trigger);
  }

  function editValue(index: number, trigger: HTMLElement) {
    const asset = portfolio.assets[index];
    openEditor({
      kind: 'value',
      name: asset.name || 'Asset ' + (index + 1),
      value: asset.value,
      save: value => { asset.value = value; save(); }
    }, trigger);
  }

  function add(trigger: HTMLButtonElement) {
    if (empty) {
      openPortfolio(trigger);
      portfolioEditor.addAsset();
    } else if (targets === TARGET_TOTAL) {
      deposit.reset(portfolio.deposit);
      open('depositSheet', trigger);
    }
  }

  function rememberDeposit(amount: number) {
    portfolio.deposit = amount;
    save();
  }

  function applyDeposit(values: number[]) {
    if (active !== 'depositSheet') return;
    saveAssets(portfolio.assets.map((asset, index) => ({ ...asset, value: values[index] / 100 })));
    close('depositSheet');
  }

  $effect(() => {
    document.documentElement.classList.toggle('modal-open', modalOpen);
  });

  onMount(() => {
    applyTheme(theme);
    save();

    const viewport = window.visualViewport;
    const root = document.documentElement;
    const iosStandalone = root.classList.contains('ios-standalone');
    let resetFrame = 0;

    function fitViewport() {
      const layoutHeight = iosStandalone ? Math.max(window.innerHeight, root.offsetHeight) : window.innerHeight;
      const keyboardOpen = viewport?.scale === 1 && layoutHeight - viewport.height > 120;
      const zoomed = viewport && viewport.scale !== 1;
      const top = keyboardOpen || zoomed ? Math.max(0, viewport?.offsetTop ?? 0) : 0;

      // WebKit can keep the keyboard's scroll offset after the viewport grows back.
      if (iosStandalone && root.classList.contains('keyboard-open') && !keyboardOpen && !zoomed) {
        cancelAnimationFrame(resetFrame);
        resetFrame = requestAnimationFrame(() => {
          if (!root.classList.contains('keyboard-open') && viewport?.scale === 1) root.scrollTop = 0;
        });
      }

      root.style.setProperty('--visual-height', (viewport?.height ?? window.innerHeight) + 'px');
      root.style.setProperty('--visual-top', top + 'px');
      root.classList.toggle('keyboard-open', keyboardOpen);
    }

    fitViewport();
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    window.addEventListener('resize', fitViewport);
    return () => {
      cancelAnimationFrame(resetFrame);
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      window.removeEventListener('resize', fitViewport);
      root.classList.remove('modal-open', 'keyboard-open');
    };
  });
</script>

<main class="app" inert={modalOpen}>
  <AppHeader {theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    onSettings={trigger => open('settingsSheet', trigger)} />
  <PwaStatus />
  <Welcome hidden={!empty} />
  <Portfolio assets={portfolio.assets} {symbol} {targets} onEditName={editName} onEditValue={editValue} />
  <footer class="footer">
    <button class="primary" id="add" disabled={!empty && targets !== TARGET_TOTAL} onclick={event => add(event.currentTarget)}>
      {empty ? 'Add asset' : 'Update'}
    </button>
    <div class="micro">{empty ? 'Your portfolio stays on this device' : 'Rebalance with new funds only'}</div>
  </footer>
</main>

<Settings currency={portfolio.currency} assetCount={portfolio.assets.length} dialog={dialogFor('settingsSheet')}
  onCurrency={setCurrency} onEditPortfolio={openPortfolio} />
<PortfolioEditor bind:this={portfolioEditor} dialog={dialogFor('setup')} onEdit={openEditor} onSave={saveAssets} />
<Deposit bind:this={deposit} assets={portfolio.assets} {symbol} dialog={dialogFor('depositSheet')}
  onRemember={rememberDeposit} onApply={applyDeposit} />
<AssetEditor {edit} {symbol} nameDialog={dialogFor('nameSheet')} numberDialog={dialogFor('numberSheet')} />
<p class="storage-status" id="storageStatus" role="status" hidden={!storageError}>{storageError}</p>

<style>
  .app {
    display: flex;
    flex-direction: column;
    width: min(100%, 480px);
    height: 100dvh;
    max-height: 100dvh;
    min-height: 0;
    margin: auto;
    padding: 0 20px max(16px, env(safe-area-inset-bottom));
    border-inline: 1px solid var(--line);
    background: var(--paper);
    box-shadow: 0 20px 75px var(--shadow);
  }

  footer { flex: none; margin-top: 5px; padding-top: 13px; }
  .micro { margin-top: 9px; color: var(--muted); font-size: 12px; text-align: center; }

  .storage-status {
    position: fixed;
    z-index: 6;
    top: max(12px, env(safe-area-inset-top));
    left: 50%;
    transform: translateX(-50%);
    width: min(440px, calc(100% - 24px));
    padding: 12px 14px;
    border: 1px solid var(--blue-line);
    border-radius: 12px;
    background: var(--panel);
    font-size: 14px;
    box-shadow: 0 8px 25px var(--shadow);
  }

  @media (min-width: 600px) {
    .app {
      height: min(100dvh, 760px);
      margin: max(0px, (100dvh - 760px) / 2) auto;
      border: 1px solid var(--line);
      border-radius: 23px;
    }
  }

  @media (max-height: 680px) { footer { padding-top: 8px; } }
  :global(.keyboard-open) .app[inert] { visibility: hidden; }
  @media (max-width: 599px) {
    .app[inert] { visibility: hidden; }
    :global(.ios-standalone) .app { box-shadow: none; }
  }
  @media (display-mode: standalone) { .app { padding-top: calc(env(safe-area-inset-top, 0px) + 8px); } }
</style>
