<script lang="ts">
  import { sumMinor, toMinor } from './numbers';
  import { assetColor, formatUnits, formatAmount, percent, TARGET_TOTAL, type Asset } from './portfolio';

  let { assets, symbol, targets, onEditName, onEditValue }: {
    assets: Asset[];
    symbol: string;
    targets: number;
    onEditName: (index: number, trigger: HTMLButtonElement) => void;
    onEditValue: (index: number, trigger: HTMLButtonElement) => void;
  } = $props();

  const total = $derived(sumMinor(assets.map(asset => asset.value)));
  const weights = $derived(assets.map(asset => total ? toMinor(asset.value) / total * 100 : 0));
  const belowTarget = $derived(assets.filter((asset, index) => weights[index] - asset.target < -.05).length);
  const summary = $derived.by(() => {
    if (!assets.length) return 'No assets yet';
    if (targets !== TARGET_TOTAL) return 'Total targets: ' + percent(targets / 100);
    if (!total) return 'Enter current values';
    return belowTarget ? `Below target: ${belowTarget} of ${assets.length}` : 'Portfolio on target';
  });

  const visibleWeights = $derived(weights.map((weight, index) => ({ weight, index })).filter(({ weight }) => weight > 0));
  const chartLabel = $derived(visibleWeights.length
    ? 'Portfolio allocation: ' + visibleWeights.map(({ weight, index }) => assets[index].name + ' ' + percent(weight)).join(', ')
    : 'Portfolio allocation: no value yet');

  const circlePoint = (angle: number) => `${60 + 50 * Math.cos(angle)} ${60 + 50 * Math.sin(angle)}`;

  const segments = $derived.by(() => {
    let angle = -Math.PI / 2;
    return visibleWeights.map(({ weight, index }) => {
      const sweep = weight / 100 * Math.PI * 2;
      // Trim each arc to leave a gap between its rounded caps.
      const length = sweep * 50;
      const width = Math.min(10, length * .65);
      const gap = Math.min(visibleWeights.length === 1 ? 1.5 : 3, length * .12);
      const inset = (width + gap) / 100;
      const start = angle + inset;
      const end = angle + sweep - inset;
      angle += sweep;
      return {
        path: `M ${circlePoint(start)} A 50 50 0 ${end - start > Math.PI ? 1 : 0} 1 ${circlePoint(end)}`,
        color: assetColor(index),
        width
      };
    });
  });
</script>

<section class="summary" hidden={!assets.length}>
  <div>
    <div class="label">Portfolio value</div>
    <div class="total" id="total">{symbol}{formatAmount(total / 100)}</div>
    <div class="sub" id="summarySub">{summary}</div>
  </div>
  <div class="donut" id="donut" role="img" aria-label={chartLabel}>
    <svg class="donut-chart" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      {#if segments.length}
        {#key segments}
          <defs>
            <mask id="donutReveal" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
              <circle class="donut-reveal" cx="60" cy="60" r="50" pathLength="1" transform="rotate(-90 60 60)" />
            </mask>
          </defs>
          <g mask="url(#donutReveal)">
            {#each segments as { path, color, width }}
              <path class="donut-segment" d={path} stroke={color} style:stroke-width={width} />
            {/each}
          </g>
        {/key}
      {:else}
        <circle class="donut-track" cx="60" cy="60" r="50" />
      {/if}
    </svg>
    <div class="donut-label">
      <b id="assetCount">{assets.length}</b><span>{assets.length === 1 ? 'asset' : 'assets'}</span>
    </div>
  </div>
</section>

<section class="list scroll-area" aria-label="Portfolio assets" hidden={!assets.length}>
  <div class="port-head"><h1>Assets</h1><span>Actual / Target</span></div>
  <div id="assets">
    {#each assets as asset, index}
      {@const name = asset.name || 'Asset ' + (index + 1)}
      {@const diff = weights[index] - asset.target}
      {@const onTarget = Math.abs(diff) < .05}
      {@const delta = onTarget ? 'even' : diff < 0 ? 'under' : 'over'}
      {@const amount = symbol + formatAmount(asset.value)}
      <article class="asset">
        <div class="asset-top">
          {#if asset.id}
            <span class="asset-name"><span class="dot" style:background={assetColor(index)}></span><span>{name}</span></span>
            <span class="value-amount">{amount}</span>
          {:else}
          <button class="asset-name" data-name-index={index} aria-label={'Edit name of ' + name}
            onclick={event => onEditName(index, event.currentTarget)}>
            <span class="dot" style:background={assetColor(index)}></span><span>{name}</span>
          </button>
          <button class="value-button" data-value-index={index} aria-label={`Edit value of ${name}: ${amount}`}
            onclick={event => onEditValue(index, event.currentTarget)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
              stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
              <path d="m15 5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z" />
            </svg>
            <span class="value-amount">{amount}</span>
          </button>
          {/if}
        </div>
        {#if asset.quantity !== undefined || asset.price !== undefined}
          <div class="units">
            {#if asset.quantity !== undefined}{formatUnits(asset.quantity)}{asset.price ? ' × ' : ' units'}{/if}
            {#if asset.price}{asset.estimated ? '≈ ' : ''}{symbol}{formatUnits(asset.price)}{/if}
          </div>
        {/if}
        <div class="asset-bottom">
          <span><b>{percent(weights[index])}</b> / {percent(asset.target)}</span>
          <span class={`delta ${delta}`} title="Actual weight minus target weight"
            aria-label={onTarget ? 'On target' : `${formatAmount(Math.abs(diff))} percentage points ${diff < 0 ? 'below' : 'above'} target`}>
            {onTarget ? 'On target' : (diff > 0 ? '+' : '−') + percent(Math.abs(diff))}
          </span>
        </div>
        <div class="bar">
          <i style:width={weights[index] + '%'} style:background={assetColor(index)}></i>
          <em title="Target weight" style:left={`clamp(0%, ${asset.target}%, calc(100% - 2px))`}></em>
        </div>
      </article>
    {/each}
  </div>
</section>

<style>
  .units { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
  .summary {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    margin: 3px 0 21px;
    padding: 18px 17px;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: linear-gradient(125deg, var(--panel), var(--panel2));
  }

  .label, .sub, .asset-bottom, .port-head span { color: var(--muted); }
  .label { font-size: 14px; }
  .sub, .asset-bottom, .port-head span { font-size: 13px; }

  .summary > div:first-child { flex: 1; min-width: 0; container-type: inline-size; }
  .total {
    margin: 4px 0 9px;
    font: 740 34px/1.1 var(--heading-font);
    font-size: clamp(19px, 17cqi, 34px);
    font-variant-numeric: tabular-nums;
    letter-spacing: -1.3px;
    overflow-wrap: anywhere;
  }

  .donut {
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 102px;
    height: 102px;
  }

  .donut-label {
    position: relative;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.2;
    text-align: center;
    pointer-events: none;
  }

  .donut-label b { display: block; color: var(--ink); font-size: 20px; letter-spacing: -.6px; }
  .donut-chart { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .donut-segment, .donut-track { fill: none; stroke-width: 10; stroke-linecap: round; }
  .donut-track { stroke: var(--track); }
  .donut-reveal {
    fill: none;
    stroke: white;
    stroke-width: 24;
    stroke-dasharray: 1;
    animation: donut-draw 1s cubic-bezier(.22,.6,.35,1) both;
  }

  @keyframes donut-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) { .donut-reveal { animation: none; } }

  .list { min-height: 0; flex: 1; overflow: auto; padding-right: 6px; scrollbar-gutter: stable; }

  .port-head {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 8px;
    background: var(--paper);
  }

  .asset { padding: 14px 0; border-bottom: 1px solid var(--line); }
  .asset-top, .asset-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .asset-top { margin-bottom: 7px; }
  .asset-bottom b { color: var(--ink); font-weight: 650; }
  .asset-name {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 0;
    border-radius: 4px;
    font-weight: 700;
    text-align: left;
  }

  .asset-name:hover { color: var(--accent-text); }
  .asset-name span:last-child, .value-amount { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dot { width: 10px; height: 10px; flex: none; border-radius: 3px; }

  .value-button {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    max-width: 60%;
    min-width: 0;
    height: 38px;
    padding: 4px 0;
    font: 700 20px/1.4 var(--heading-font);
    font-size: clamp(19px, 17cqi, 34px);
    font-variant-numeric: tabular-nums;
    letter-spacing: -.45px;
    transition: color .16s;
    -webkit-tap-highlight-color: transparent;
  }

  .value-button svg { width: 15px; height: 15px; flex: none; color: var(--muted); }
  .value-button:hover, .value-button:hover svg, .value-button:focus-visible svg { color: var(--accent-text); }
  .value-button:focus { outline: none; }
  .value-button:focus-visible .value-amount {
    text-decoration: underline;
    text-decoration-color: var(--focus);
    text-underline-offset: 5px;
  }
  .value-amount { min-width: 0; }

  .delta { border-radius: 5px; padding: 3px 8px; font-weight: 700; white-space: nowrap; }
  .under { color: var(--under-text); background: var(--under-bg); }
  .over { color: var(--over-text); background: var(--over-bg); }
  .even { color: var(--even-text); background: var(--even-bg); }

  .bar, .bar i { height: 4px; border-radius: 4px; }
  .bar { position: relative; margin-top: 8px; background: var(--track); }
  .bar i, .bar em { position: absolute; }
  .bar em { top: -3px; width: 2px; height: 10px; border-radius: 1px; background: var(--muted); }

  @media (max-width: 380px) {
    .summary { padding-inline: 13px; gap: 10px; }
    .donut { width: 84px; height: 84px; }
  }

  @media (max-height: 680px) {
    .summary { padding: 12px; margin-bottom: 13px; }
    .donut { width: 84px; height: 84px; }
    .asset { padding: 10px 0; }
  }
</style>
