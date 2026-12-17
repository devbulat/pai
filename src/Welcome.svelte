<script lang="ts">
  let { hidden }: { hidden: boolean } = $props();
</script>

<section class="welcome" id="welcome" aria-labelledby="welcomeTitle" {hidden}>
  <svg class="welcome-art" viewBox="0 0 280 220" fill="none" aria-hidden="true" focusable="false">
    <ellipse cx="140" cy="116" rx="119" ry="89" fill="var(--blue-tint)" opacity=".5"/>
    <circle cx="238" cy="48" r="5" fill="#8d8bfa" opacity=".65"/>
    <circle cx="34" cy="158" r="4" fill="#4ac9d4" opacity=".8"/>
    <rect x="48" y="37" width="186" height="143" rx="22" fill="var(--panel)" stroke="var(--line)" transform="rotate(-9 141 108)"/>
    <rect x="41" y="49" width="198" height="145" rx="22" fill="var(--paper)" stroke="var(--blue-line)"/>
    <path d="M59 72h25" stroke="var(--line)" stroke-width="5" stroke-linecap="round"/>
    <circle cx="107" cy="124" r="36" stroke="var(--track)" stroke-width="9" stroke-dasharray="3 11" stroke-linecap="round"/>
    <path d="M107 88a36 36 0 0 1 35.4 29.4" stroke="#3298f6" stroke-width="9" stroke-linecap="round"/>
    <path d="M142.4 130.6a36 36 0 0 1-46.5 27.6" stroke="#8d8bfa" stroke-width="9" stroke-linecap="round"/>
    <path d="M85.8 153.1a36 36 0 0 1 7.4-62.4" stroke="#4ac9d4" stroke-width="9" stroke-linecap="round"/>
    <circle cx="168" cy="105" r="4" fill="#3298f6"/>
    <path d="M181 105h34" stroke="var(--line)" stroke-width="5" stroke-linecap="round"/>
    <circle cx="168" cy="125" r="4" fill="#8d8bfa"/>
    <path d="M181 125h25" stroke="var(--line)" stroke-width="5" stroke-linecap="round"/>
    <circle cx="168" cy="145" r="4" fill="#4ac9d4"/>
    <path d="M181 145h30" stroke="var(--line)" stroke-width="5" stroke-linecap="round"/>
    <circle cx="232" cy="183" r="24" fill="var(--action)" stroke="var(--paper)" stroke-width="5"/>
    <path d="M232 175v16m-8-8h16" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
  </svg>
  <h1 id="welcomeTitle">Start your portfolio</h1>
  <p>Add your assets, set your target mix, and keep it balanced with every deposit.</p>
</section>

<style>
  .welcome {
    display: flex;
    flex: 1;
    min-height: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    overflow: auto;
    padding: 16px 12px 28px;
    text-align: center;
  }

  .welcome-art { width: min(100%, 280px); height: auto; max-height: 30dvh; flex: none; }
  h1 { font-size: 27px; letter-spacing: -.8px; line-height: 1.2; }
  p { max-width: 290px; font-size: 15px; line-height: 1.6; color: var(--muted); }

  @media (max-height: 600px) {
    .welcome { gap: 10px; padding-block: 8px; }
    h1 { font-size: 24px; }
    p { font-size: 14px; }
  }
</style>
