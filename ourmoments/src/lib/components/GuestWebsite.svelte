<script>
  import { applyDraftToTemplate, templateUrl } from '../exact-template-bridge.js'
  import { createDraft } from '../draft.js'

  let { site, isPublic = false, onBack, onReply } = $props()
  let draft = $derived(site?.draft ?? (site ? createDraft(site.occasionId, site.templateId) : null))

  function prepareWebsite(event) {
    const document = event.currentTarget.contentDocument
    applyDraftToTemplate(document, draft, draft.templateId)
    document?.addEventListener('submit', (event) => {
      const form = event.target
      if (!form.closest('.rsvp-section')) return
      event.preventDefault()
      event.stopImmediatePropagation()

      const fields = new FormData(form)
      const name = form.querySelector('input[autocomplete="name"]')?.value.trim()
      const contact = form.querySelector('input[autocomplete="email"]')?.value.trim() ?? ''
      const attendance = fields.get('attendance')
      const declined = ['no', 'declined', 'Sorry to miss it'].includes(attendance)
      const party = declined ? 1 : Number(form.querySelector('input[type="number"]')?.value || 1)
      const note = form.querySelector('textarea')?.value.trim() ?? ''
      const valid = name && attendance && Number.isInteger(party) && party >= 1 && party <= 12
        && (!form.querySelector('input[autocomplete="email"]') || contact)
      let status = form.querySelector('.form-note, [data-local-rsvp-status]')
      if (!status) {
        status = document.createElement('p')
        status.dataset.localRsvpStatus = ''
        status.setAttribute('role', 'status')
        form.append(status)
      }
      status.style.display = 'block'
      if (!valid) {
        status.textContent = 'Enter your name, attendance and required contact details.'
        return
      }

      const result = onReply({ name: name.slice(0, 120), contact: contact.slice(0, 160), party, note: note.slice(0, 500), status: declined ? 'declined' : 'attending' })
      if (result && typeof result.then === 'function') {
        status.textContent = 'Saving your response…'
        result.then((message) => {
          status.textContent = message
        }).catch(() => {
          status.textContent = 'Your response could not be saved. Please try again.'
        })
      } else {
        status.textContent = result
      }
    }, true)
  }
</script>

<main class="guest-website">
  <header>
    <button class="back-button" type="button" onclick={onBack}>← {isPublic ? 'ourmoments.io' : site ? 'Dashboard' : 'Home'}</button>
    {#if site}<p>{isPublic ? 'You are invited' : 'Invitation preview · This browser'}</p>{/if}
  </header>
  {#if draft}
    <iframe src={templateUrl(draft.templateId)} title={site.title} onload={prepareWebsite}></iframe>
  {:else}
    <div class="guest-website__empty"><h1>Invitation unavailable</h1><p>This preview is available in the browser where the event was saved.</p></div>
  {/if}
</main>

<style>
  .guest-website {
    display: grid;
    height: 100dvh;
    grid-template-rows: auto minmax(0, 1fr);
  }

  header {
    display: flex;
    padding: 8px var(--page-gutter);
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--paper);
  }

  header .back-button {
    width: auto;
    min-height: 44px;
    padding-inline: 10px;
  }

  header p {
    color: var(--muted);
    font-size: .79rem;
  }

  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }

  .guest-website__empty {
    padding: 48px var(--page-gutter);
  }
</style>
