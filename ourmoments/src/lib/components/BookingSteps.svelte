<script>
  import LogoMark from './LogoMark.svelte'

  let { step, backLabel, onBack } = $props()
  const labels = ['Edit design', 'Choose plan', 'Checkout', 'Dashboard']
</script>

<header class="booking-header">
  <span class="brand"><LogoMark /><span>ourmoments<span>.io</span></span></span>
  <nav aria-label="Setup progress">
    <ol>
      {#each labels as label, index}
        <li aria-current={index + 1 === step ? 'step' : undefined} class:complete={index + 1 < step}>
          <span aria-hidden="true">{index + 1 < step ? '✓' : index + 1}</span>{label}
        </li>
      {/each}
    </ol>
  </nav>
  <button class="back-button" type="button" onclick={onBack}><span aria-hidden="true">←</span> {backLabel}</button>
</header>

<style>
  .booking-header {
    display: grid;
    padding: 14px var(--page-gutter);
    border-bottom: 1px solid var(--line);
    background: var(--paper);
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 16px;
  }

  .booking-header .back-button {
    display: inline-flex;
    justify-self: end;
    width: auto;
    min-height: 44px;
    padding-inline: 12px;
    align-items: center;
    gap: 6px;
    font-size: .79rem;
    white-space: nowrap;
  }

  ol,
  li {
    display: flex;
    align-items: center;
  }

  ol {
    padding: 0;
    margin: 0;
    gap: clamp(8px, 2vw, 24px);
    list-style: none;
  }

  li {
    gap: 6px;
    color: var(--muted);
    font-size: .79rem;
  }

  li span {
    display: grid;
    width: 23px;
    height: 23px;
    border: 1px solid var(--line);
    border-radius: 50%;
    place-items: center;
    flex: none;
  }

  li.complete,
  li[aria-current='step'] {
    color: var(--ink);
  }

  li[aria-current='step'] {
    font-weight: 750;
  }

  li[aria-current='step'] span {
    border-color: var(--ink);
    color: var(--paper);
    background: var(--ink);
  }

  @media (max-width: 760px) {
    .booking-header {
      padding-inline: 14px;
      grid-template-columns: 1fr auto;
      gap: 10px;
    }

    nav {
      grid-column: 1 / -1;
      grid-row: 2;
    }

    ol {
      justify-content: space-between;
    }

    li {
      flex-direction: column;
      text-align: center;
    }
  }
</style>
