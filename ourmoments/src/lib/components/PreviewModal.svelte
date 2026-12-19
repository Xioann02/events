<script>
  import { onMount } from 'svelte'
  import { getTemplate } from '../catalog.js'
  import PreviewFrame from './PreviewFrame.svelte'

  let { draft, onUseDesign, onClose } = $props()
  let closeButton
  let dialog
  let mode = $state('desktop')
  let template = $derived(getTemplate(draft.templateId))

  onMount(() => {
    const returnFocusTo = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (window.matchMedia('(max-width: 760px)').matches) mode = 'mobile'
    closeButton?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      returnFocusTo?.focus?.()
    }
  })

  function handleKeydown(event) {
    if (event.key === 'Escape') onClose()
    if (event.key !== 'Tab') return

    const focusable = [...dialog.querySelectorAll('button:not(:disabled), iframe')]
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable.at(-1)

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="modal-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && onClose()}>
  <div class="preview-modal" role="dialog" aria-modal="true" aria-label={`${template.name} preview`} bind:this={dialog}>
    <header class="preview-modal__header">
      <div class="preview-modal__switch" role="group" aria-label="Preview size">
        <button type="button" aria-pressed={mode === 'desktop'} onclick={() => (mode = 'desktop')}>Web</button>
        <button type="button" aria-pressed={mode === 'mobile'} onclick={() => (mode = 'mobile')}>Mobile</button>
      </div>
      <div class="preview-modal__actions">
        <button class="button button--dark preview-modal__use-design" type="button" onclick={() => onUseDesign(draft.templateId)}>Use this design</button>
        <button class="modal-close" type="button" onclick={onClose} bind:this={closeButton} aria-label="Close preview">×</button>
      </div>
    </header>

    <div class="preview-modal__stage">
      <PreviewFrame {draft} {mode} showChrome={false} fill />
    </div>

  </div>
</div>
