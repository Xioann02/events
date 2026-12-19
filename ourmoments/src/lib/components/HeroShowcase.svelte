<script>
  import { applyDraftToTemplate, templateUrl } from '../exact-template-bridge.js'
  import { createShowcaseSite, demoMessage } from '../showcase-demo.js'

  const site = createShowcaseSite()
  const websiteUrl = templateUrl(site.templateId)
  const dashboardUrl = '?showcase=dashboard'
  let activeView = $state('website')
  let dashboardOpened = $state(false)
  let dashboardFrame = $state()
  let dashboardReady = false
  let pendingReply = null

  function showView(view) {
    activeView = view
    if (view === 'dashboard') dashboardOpened = true
  }

  function sendPendingReply() {
    if (!dashboardReady || !dashboardFrame?.contentWindow || !pendingReply) return
    dashboardFrame.contentWindow.postMessage(pendingReply, window.location.origin)
    pendingReply = null
  }

  function receiveDashboardMessage(event) {
    if (event.origin !== window.location.origin || event.source !== dashboardFrame?.contentWindow) return
    if (event.data?.type === demoMessage.ready) {
      dashboardReady = true
      sendPendingReply()
    } else if (event.data?.type === demoMessage.website) {
      showView('website')
    }
  }

  function prepareWebsite(event) {
    const document = event.currentTarget.contentDocument
    if (document?.body?.dataset.theme !== site.templateId) return

    applyDraftToTemplate(document, site.draft, site.templateId)
    const form = document.querySelector('.rsvp-form')
    if (!form) return
    const nameInput = form.elements.namedItem('name')
    const noteInput = form.elements.namedItem('note')
    const attendanceInput = form.elements.namedItem('attendance')
    const status = form.querySelector('.form-note')
    nameInput.maxLength = 80
    nameInput.autocomplete = 'off'
    nameInput.pattern = '.*\\S.*'
    noteInput.maxLength = 500
    attendanceInput.options[0].value = 'attending'
    attendanceInput.options[1].value = 'declined'
    for (const link of document.querySelectorAll('.timeline-content a')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const fields = new FormData(form)
      pendingReply = {
        type: demoMessage.rsvp,
        name: String(fields.get('name') ?? '').trim(),
        party: Number(fields.get('guests')),
        note: String(fields.get('note') ?? ''),
        status: fields.get('attendance'),
      }
      sendPendingReply()
      status.textContent = 'Demo RSVP saved. Open the host dashboard to see your reply.'
    })
  }

</script>

<svelte:window onmessage={receiveDashboardMessage} />

<div class="hero-showcase" id="product-preview">
  <div class="hero-showcase__toolbar">
    <div class="hero-showcase__switch" role="group" aria-label="Live product demo">
      <button type="button" aria-pressed={activeView === 'website'} aria-controls="hero-showcase-frames" onclick={() => showView('website')}>Guest website</button>
      <button type="button" aria-pressed={activeView === 'dashboard'} aria-controls="hero-showcase-frames" onclick={() => showView('dashboard')}>Host dashboard</button>
    </div>
    <span class="hero-showcase__label">{activeView === 'website' ? site.templateName : 'Sample event'}</span>
  </div>
  <div id="hero-showcase-frames">
    <iframe
      class="hero-showcase__frame hero-showcase__frame--website"
      title={`Interactive demo guest website: ${site.templateName}`}
      src={websiteUrl}
      hidden={activeView !== 'website'}
      sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
      onload={prepareWebsite}
    ></iframe>
    {#if dashboardOpened}
      <iframe
        class="hero-showcase__frame"
        title="Interactive demo host dashboard"
        src={dashboardUrl}
        hidden={activeView !== 'dashboard'}
        sandbox="allow-same-origin allow-scripts allow-forms"
        bind:this={dashboardFrame}
      ></iframe>
    {/if}
  </div>
</div>
