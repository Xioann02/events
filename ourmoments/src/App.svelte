<script>
  import { onMount, tick } from 'svelte'
  import AccountAccess from './lib/components/AccountAccess.svelte'
  import BookingSteps from './lib/components/BookingSteps.svelte'
  import CheckoutAccount from './lib/components/CheckoutAccount.svelte'
  import DashboardShell from './lib/components/DashboardShell.svelte'
  import EditorShell from './lib/components/EditorShell.svelte'
  import GuestWebsite from './lib/components/GuestWebsite.svelte'
  import PlansPage from './lib/components/PlansPage.svelte'
  import PreviewModal from './lib/components/PreviewModal.svelte'
  import Storefront from './lib/components/Storefront.svelte'
  import { getTemplate } from './lib/catalog.js'
  import { createDashboardData, recordInvitationReply } from './lib/dashboard-data.js'
  import { getPlan } from './lib/plans.js'
  import { adaptDraftToOccasion, createCartItem, createDraft, createPlanCartItem } from './lib/draft.js'
  import { readStorage, loadWorkspace, workspaceKey, draftKey } from './lib/workspace.js'

  let screen = $state('home')
  let selectedOccasionId = $state('wedding')
  let draft = $state(createDraft())
  let previewDraft = $state(null)
  let accountAccessOpen = $state(false)
  let editingPurchased = $state(false)
  let account = $state(null)
  let purchasedSites = $state([])
  let dashboards = $state({})
  let activeSiteId = $state('')
  let selectedPlanId = $state('')
  let checkoutError = $state('')
  let storageWarning = $state('')
  let toast = $state('')
  let toastTimer
  let hydrated = $state(false)

  let currentSite = $derived(purchasedSites.find((site) => site.id === activeSiteId))
  let plan = $derived(getPlan(selectedPlanId))
  let order = $derived(screen === 'checkout' && plan ? createPlanCartItem(plan, draft) : null)

  onMount(() => {
    const saved = loadWorkspace()
    account = saved.account
    purchasedSites = saved.sites
    dashboards = saved.dashboards
    applyLocation()
    hydrated = true
    window.addEventListener('popstate', applyLocation)
    return () => {
      window.removeEventListener('popstate', applyLocation)
      window.clearTimeout(toastTimer)
    }
  })

  $effect(() => {
    if (!hydrated || editingPurchased || !['editor', 'plans', 'checkout'].includes(screen)) return
    try {
      sessionStorage.setItem(draftKey(draft.id), JSON.stringify(draft))
    } catch {
      storageWarning = 'This browser could not save a draft for reload. Your current edits are still open.'
    }
  })

  $effect(() => {
    if (hydrated && account) persistWorkspace(account, purchasedSites, dashboards)
  })

  function persistWorkspace(profile, sites, data) {
    try {
      localStorage.setItem(workspaceKey, JSON.stringify({ account: profile, sites, dashboards: data }))
      storageWarning = ''
      return true
    } catch {
      storageWarning = 'This browser could not save your event data. Check the browser’s available storage.'
      return false
    }
  }

  function notify(message) {
    toast = message
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toast = ''), 3300)
  }

  function applyLocation() {
    const params = new URLSearchParams(window.location.search)
    previewDraft = null
    accountAccessOpen = false
    checkoutError = ''
    editingPurchased = false
    selectedPlanId = getPlan(params.get('plan'))?.id ?? ''

    if (params.has('invitation')) {
      activeSiteId = params.get('invitation')
      screen = 'invitation'
      return
    }

    if (params.has('dashboard') || params.get('source') === 'dashboard') {
      const site = purchasedSites.find((item) => item.id === params.get('site')) ?? purchasedSites[0]
      if (account && site) {
        activeSiteId = site.id
        editingPurchased = params.has('editor')
        if (editingPurchased) {
          draft = site.draft ? structuredClone($state.snapshot(site.draft)) : createDraft(site.occasionId, site.templateId)
          screen = 'editor'
        } else {
          screen = 'dashboard'
        }
        return
      }
    }

    const draftId = params.get('draft')
    const completed = draftId && purchasedSites.find((site) => site.draft?.id === draftId)
    if (completed) {
      openDashboard(completed.id, true)
      return
    }

    const savedDraft = draftId && (draft.id === draftId ? draft : readStorage(window.sessionStorage, draftKey(draftId)))
    if (savedDraft?.id === draftId && savedDraft?.templateId && savedDraft?.sections) {
      draft = savedDraft
      selectedOccasionId = draft.occasionId
      screen = params.has('checkout') && selectedPlanId ? 'checkout' : params.has('plans') || params.has('checkout') ? 'plans' : 'editor'
      return
    }

    if (params.has('editor') && params.get('source') !== 'dashboard') {
      const templateId = params.get('editor')
      draft = createDraft(params.get('occasion') ?? featuredOccasion(templateId), templateId)
      selectedOccasionId = draft.occasionId
      navigate('editor', editorParams(), true)
      return
    }

    screen = 'home'
    if (params.has('plans') || params.has('checkout')) {
      window.history.replaceState({}, '', `${window.location.pathname}#plans`)
      tick().then(() => document.getElementById('plans')?.scrollIntoView())
      if (draftId) notify('That draft is unavailable in this tab. Choose a design to start again.')
    }
  }

  function navigate(nextScreen, params = {}, replace = false, hash = '') {
    screen = nextScreen
    const query = new URLSearchParams(params).toString()
    window.history[replace ? 'replaceState' : 'pushState']({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${hash}`)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function editorParams() {
    return {
      editor: draft.templateId,
      occasion: draft.occasionId,
      ...(editingPurchased ? { source: 'dashboard', site: activeSiteId } : { draft: draft.id }),
      ...(!editingPurchased && selectedPlanId ? { plan: selectedPlanId } : {}),
    }
  }

  function featuredOccasion(templateId) {
    return getTemplate(templateId).featuredOccasionId ?? selectedOccasionId
  }

  function openEditor(templateId) {
    draft = createDraft(featuredOccasion(templateId), templateId)
    editingPurchased = false
    previewDraft = null
    navigate('editor', editorParams())
  }

  function returnToEditor() {
    navigate('editor', editorParams())
  }

  function openPlans() {
    navigate('plans', { plans: '1', draft: draft.id, ...(selectedPlanId ? { plan: selectedPlanId } : {}) })
  }

  function openCheckout(planId) {
    if (!getPlan(planId)) return
    selectedPlanId = planId
    checkoutError = ''
    navigate('checkout', { checkout: '1', draft: draft.id, plan: planId })
  }

  async function startWithPlan(planId) {
    selectedPlanId = planId
    navigate('home', { plan: planId }, false, '#templates')
    await tick()
    document.getElementById('templates')?.scrollIntoView()
    notify('Choose a design for your event.')
  }

  function returnHome() {
    selectedOccasionId = draft.occasionId
    selectedPlanId = ''
    editingPurchased = false
    navigate('home')
  }

  async function returnToTemplates() {
    selectedOccasionId = draft.occasionId
    navigate('home', selectedPlanId ? { plan: selectedPlanId } : {}, false, '#templates')
    await tick()
    document.getElementById('templates')?.scrollIntoView()
  }

  function openDashboard(siteId = activeSiteId, replace = false) {
    const site = purchasedSites.find((item) => item.id === siteId) ?? purchasedSites[0]
    if (!account || !site) return
    activeSiteId = site.id
    editingPurchased = false
    navigate('dashboard', { dashboard: 'overview', site: site.id }, replace)
  }

  function requestAccountAccess() {
    if (account && purchasedSites.length) openDashboard()
    else accountAccessOpen = true
  }

  function openSampleDashboard() {
    const profile = account ?? { firstName: 'Demo', lastName: 'Host', email: 'demo@ourmoments.io', isSample: true }
    const site = { ...createCartItem(createDraft()), isSample: true, updatedAt: new Date().toISOString() }
    const nextDashboards = { ...dashboards, [site.id]: createDashboardData(site) }
    account = profile
    purchasedSites = [site, ...purchasedSites]
    dashboards = nextDashboards
    accountAccessOpen = false
    openDashboard(site.id)
  }

  function openPurchasedEditor() {
    if (!currentSite) return
    draft = currentSite.draft ? structuredClone($state.snapshot(currentSite.draft)) : createDraft(currentSite.occasionId, currentSite.templateId)
    editingPurchased = true
    navigate('editor', editorParams())
  }

  function previewSavedWebsite() {
    if (currentSite) navigate('invitation', { invitation: currentSite.id })
  }

  function saveInvitationReply(reply) {
    if (!currentSite?.draft?.sections?.rsvp) return 'RSVPs are closed for this invitation.'
    const data = { ...dashboards, [currentSite.id]: recordInvitationReply(dashboards[currentSite.id], reply) }
    if (!persistWorkspace(account, purchasedSites, data)) return 'Your response could not be saved in this browser.'
    dashboards = data
    return 'Response saved to the dashboard in this browser.'
  }

  function savePurchasedDraft() {
    if (!currentSite) return
    const updated = { ...currentSite, ...createCartItem(draft), id: currentSite.id, price: currentSite.price, updatedAt: new Date().toISOString() }
    const sites = purchasedSites.map((site) => site.id === updated.id ? updated : site)
    const data = { ...dashboards, [updated.id]: { ...dashboards[updated.id], eventName: updated.title } }
    if (!persistWorkspace(account, sites, data)) return
    purchasedSites = sites
    dashboards = data
    openDashboard(updated.id, true)
    notify('Website changes saved.')
  }

  function changeEditorOccasion(occasionId) {
    if (occasionId === draft.occasionId) return
    draft = adaptDraftToOccasion(draft, occasionId)
    selectedOccasionId = draft.occasionId
    window.history.replaceState({}, '', `?${new URLSearchParams(editorParams())}`)
    notify('Occasion copy updated. Your date and place were kept.')
  }

  function changeEditorTemplate() {
    window.history.replaceState({}, '', `?${new URLSearchParams(editorParams())}`)
  }

  function completePurchase(profile) {
    if (screen !== 'checkout' || !order) return
    const completed = purchasedSites.find((site) => site.draft?.id === draft.id)
    if (completed) {
      openDashboard(completed.id, true)
      return
    }

    const now = new Date().toISOString()
    const site = { ...order, purchasedAt: now, updatedAt: now }
    const sites = [site, ...purchasedSites]
    const data = { ...dashboards, [site.id]: createDashboardData(site, { sample: false }) }
    if (!persistWorkspace(profile, sites, data)) {
      checkoutError = 'Your order could not be saved in this browser. Free up some browser storage and try again.'
      return
    }

    account = profile
    purchasedSites = sites
    dashboards = data
    openDashboard(site.id, true)
    notify('Your event dashboard is ready.')
  }
</script>

<svelte:head>
  <title>{screen === 'home' ? 'ourmoments.io — The art of the digital invitation' : screen === 'plans' ? 'Choose a plan — ourmoments.io' : screen === 'checkout' ? 'Checkout — ourmoments.io' : screen === 'dashboard' ? `${currentSite?.title ?? 'Event'} dashboard — ourmoments.io` : screen === 'invitation' ? currentSite?.title ?? 'Invitation preview' : `Edit ${draft.title} — ourmoments.io`}</title>
  <meta name="description" content="Considered digital invitations for weddings, birthdays and every gathering worth remembering." />
</svelte:head>

{#if screen === 'home'}
  <Storefront {selectedOccasionId} onCustomize={openEditor} onPreview={(templateId) => (previewDraft = createDraft(featuredOccasion(templateId), templateId))} onAccountAccess={requestAccountAccess} onBuyPlan={startWithPlan} />
{:else if screen === 'plans'}
  <BookingSteps step={2} backLabel="Back to editing" onBack={returnToEditor} />
  <main class="storefront">
    <div class="storefront-plans">
      <PlansPage standalone title={draft.title} templateName={getTemplate(draft.templateId).name} {selectedPlanId} onBuyPlan={openCheckout} />
    </div>
  </main>
{:else if screen === 'checkout' && order && plan}
  {#key draft.id}
    <CheckoutAccount item={order} {plan} existingAccount={account?.isSample ? null : account} error={checkoutError} onBack={openPlans} onEdit={returnToEditor} onComplete={completePurchase} />
  {/key}
{:else if screen === 'dashboard' && account && currentSite}
  {#key currentSite.id}
    <DashboardShell {account} site={currentSite} sites={purchasedSites} bind:data={dashboards[currentSite.id]} onSelectSite={openDashboard} onHome={returnHome} onEditWebsite={openPurchasedEditor} onPreviewWebsite={previewSavedWebsite} onNotify={notify} />
  {/key}
{:else if screen === 'invitation'}
  <GuestWebsite site={currentSite} onBack={currentSite ? () => openDashboard() : returnHome} onReply={saveInvitationReply} />
{:else if screen === 'editor'}
  <EditorShell bind:draft onBack={editingPurchased ? () => openDashboard() : returnToTemplates} backLabel={editingPurchased ? 'Back to dashboard' : 'Back to templates'} onOccasionChange={changeEditorOccasion} onTemplateChange={changeEditorTemplate} onAddToCart={editingPurchased ? savePurchasedDraft : openPlans} primaryActionLabel={editingPurchased ? 'Save website' : 'Choose a plan'} showCart={false} />
{/if}

{#if previewDraft}
  <PreviewModal draft={previewDraft} onUseDesign={openEditor} onClose={() => (previewDraft = null)} />
{/if}

{#if accountAccessOpen}
  <AccountAccess onClose={() => (accountAccessOpen = false)} onLogin={openSampleDashboard} />
{/if}

{#if toast || storageWarning}
  <div class="toast" role="status">{storageWarning || toast}</div>
{/if}
