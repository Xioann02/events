<script>
  import { onMount } from 'svelte'
  import LogoMark from './LogoMark.svelte'

  let { onClose, onLogin } = $props()
  let closeButton

  onMount(() => {
    const trigger = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButton?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      trigger?.focus()
    }
  })
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') onClose() }} />

<div class="account-access-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && onClose()}>
  <div class="account-access" role="dialog" aria-modal="true" aria-labelledby="account-access-title">
    <button class="account-access__close" type="button" bind:this={closeButton} onclick={onClose} aria-label="Close">×</button>
    <div class="account-access__brand"><LogoMark /><span>ourmoments<span>.io</span></span></div>
    <span class="account-access__eyebrow">Demo dashboard</span>
    <h2 id="account-access-title">Explore a sample event.</h2>
    <p>Try the planning tools with sample guests and an invitation. Events you set up are saved separately in this browser.</p>
    <button class="checkout-submit" type="button" onclick={onLogin}>Open sample dashboard <span aria-hidden="true">→</span></button>
  </div>
</div>
