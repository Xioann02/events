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
  import { clerkEnabled, clerkProfile, getClerk } from './lib/auth/clerk.js'
  import { cloudWorkspaceEnabled, loadCloudWorkspace, loadPublicInvitation, saveCloudWorkspace, savePublicRsvp } from './lib/cloud-workspace.js'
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
  let clerkClient = $state(null)
  let cloudMode = $state(false)
  let publicInvitation = $state(false)
  let cloudSnapshot = ''
  let cloudSyncTimer
  let removeClerkListener = () => {}

  let currentSite = $derived(purchasedSites.find((site) => site.id === activeSiteId))
  let plan = $derived(getPlan(selectedPlanId))
  let order = $derived(screen === 'checkout' && plan ? createPlanCartItem(plan, draft) : null)

  onMount(() => {
    const lifecycle = { disposed: false }

    void initialiseWorkspace(lifecycle)
    window.addEventListener('popstate', applyLocation)
    return () => {
      lifecycle.disposed = true
      removeClerkListener()
      window.removeEventListener('popstate', applyLocation)
      window.clearTimeout(toastTimer)
      window.clearTimeout(cloudSyncTimer)
    }
  })

  async function initialiseWorkspace(lifecycle) {
    const publicSlug = invitationSlugFromLocation()
    if (publicSlug && cloudWorkspaceEnabled()) {
      await openPublicInvitation(publicSlug)
      return
    }

    try {
      clerkClient = await getClerk()
      if (lifecycle.disposed) return
      cloudMode = Boolean(clerkClient && cloudWorkspaceEnabled())

      if (cloudWorkspaceEnabled() && !clerkClient && clerkEnabled() === false) {
        storageWarning = 'Cloud sync is enabled, but VITE_CLERK_PUBLISHABLE_KEY is missing. Running in local demo mode.'
      }

      if (cloudMode) {
        if (clerkClient.user) await hydrateCloudWorkspace()
        else {
          account = null
          purchasedSites = []
          dashboards = {}
          applyLocation()
          hydrated = true
        }

        removeClerkListener = clerkClient.addListener(() => {
          if (!cloudMode) return
          if (!clerkClient.user) {
            account = null
            purchasedSites = []
            dashboards = {}
            activeSiteId = ''
            applyLocation()
            return
          }
          void hydrateCloudWorkspace()
        })
        return
      }
    } catch (cause) {
      storageWarning = cause instanceof Error ? `Account setup could not load: ${cause.message}` : 'Account setup could not load. Running in local demo mode.'
    }

    const saved = loadWorkspace()
    account = saved.account
    purchasedSites = saved.sites
    dashboards = saved.dashboards
    applyLocation()
    hydrated = true
  }

  async function hydrateCloudWorkspace() {
    if (!clerkClient?.user) return
    hydrated = false
    try {
      const saved = await loadCloudWorkspace(clerkClient)
      account = saved.account
      purchasedSites = saved.sites
      dashboards = saved.dashboards
      cloudSnapshot = workspaceSnapshot(saved.sites, saved.dashboards)
      storageWarning = ''
    } catch (cause) {
      account = clerkProfile(clerkClient.user)
      purchasedSites = []
      dashboards = {}
      storageWarning = cause instanceof Error ? cause.message : 'Your cloud workspace could not be loaded.'
    }
    applyLocation()
    hydrated = true
  }

  function invitationSlugFromLocation() {
    const match = window.location.pathname.match(/^\/e\/([a-zA-Z0-9_-]{1,120})\/?$/)
    return match?.[1] || ''
  }

  async function openPublicInvitation(slug) {
    hydrated = false
    publicInvitation = true
    try {
      const payload = await loadPublicInvitation(slug)
      purchasedSites = payload.site ? [payload.site] : []
      dashboards = {}
      activeSiteId = payload.site?.id || ''
      screen = 'invitation'
      storageWarning = ''
    } catch (cause) {
      purchasedSites = []
      dashboards = {}
      activeSiteId = ''
      screen = 'invitation'
      storageWarning = cause instanceof Error ? cause.message : 'This invitation is unavailable.'
    }
    hydrated = true
  }

  $effect(() => {
    if (!hydrated || editingPurchased || !['editor', 'plans', 'checkout'].includes(screen)) return
    try {
      sessionStorage.setItem(draftKey(draft.id), JSON.stringify(draft))
    } catch {
      storageWarning = 'This browser could not save a draft for reload. Your current edits are still open.'
    }
  })

  $effect(() => {
    if (!hydrated || !account) return
    if (cloudMode) {
      scheduleCloudWorkspaceSave(purchasedSites, dashboards)
      return
    }
    persistWorkspace(account, purchasedSites, dashboards)
  })

  function persistWorkspace(profile, sites, data) {
    if (cloudMode) {
      scheduleCloudWorkspaceSave(sites, data)
      return true
    }

    try {
      localStorage.setItem(workspaceKey, JSON.stringify({ account: profile, sites, dashboards: data }))
      storageWarning = ''
      return true
    } catch {
      storageWarning = 'This browser could not save your event data. Check the browser’s available storage.'
      return false
    }
  }

  function workspaceSnapshot(sites, data) {
    return JSON.stringify({ sites, dashboards: data })
  }

  function scheduleCloudWorkspaceSave(sites, data) {
    if (!clerkClient?.user) return
    const snapshot = workspaceSnapshot(sites, data)
    if (snapshot === cloudSnapshot) return
    window.clearTimeout(cloudSyncTimer)
    cloudSyncTimer = window.setTimeout(async () => {
      try {
        await saveCloudWorkspace(clerkClient, sites, data)
        cloudSnapshot = snapshot
        storageWarning = ''
      } catch (cause) {
        storageWarning = cause instanceof Error ? cause.message : 'Your cloud workspace could not be saved.'
      }
    }, 450)
  }

  function notify(message) {
    toast = message
    window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (toast = ''), 3300)
  }

  function applyLocation() {
    const publicSlug = invitationSlugFromLocation()
    if (publicSlug && cloudWorkspaceEnabled()) {
      void openPublicInvitation(publicSlug)
      return
    }

    publicInvitation = false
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
    const pathname = window.location.pathname.startsWith('/e/') ? '/' : window.location.pathname
    window.history[replace ? 'replaceState' : 'pushState']({}, '', `${pathname}${query ? `?${query}` : ''}${hash}`)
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

  async function openCheckout(planId) {
    if (!getPlan(planId)) return
    selectedPlanId = planId
    checkoutError = ''
    navigate('checkout', { checkout: '1', draft: draft.id, plan: planId })
    if (cloudMode && !clerkClient?.user) {
      await clerkClient.redirectToSignIn({ redirectUrl: window.location.href })
    }
  }

  async function startWithPlan(planId) {
    selectedPlanId = planId
    navigate('home', { plan: planId }, false, '#templates')
    await tick()
    document.getElementById('templates')?.scrollIntoView()
    notify('Choose a design for your event.')
  }

  function returnHome() {
    publicInvitation = false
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

  async function requestAccountAccess() {
    if (cloudMode) {
      if (!clerkClient?.user) {
        await clerkClient.redirectToSignIn({ redirectUrl: window.location.href })
        return
      }
      await hydrateCloudWorkspace()
      if (purchasedSites.length) openDashboard()
      else openStarterDashboard()
      return
    }
    if (account && purchasedSites.length) openDashboard()
    else accountAccessOpen = true
  }

  function openStarterDashboard() {
    if (!account) return
    const now = new Date().toISOString()
    const starterDraft = createDraft()
    const site = {
      ...createCartItem(starterDraft),
      title: 'My event',
      draft: { ...starterDraft, title: 'My event' },
      isStarter: true,
      purchasedAt: now,
      updatedAt: now,
    }
    const sites = [site]
    const data = { [site.id]: createDashboardData(site, { sample: false }) }
    if (!persistWorkspace(account, sites, data)) return
    purchasedSites = sites
    dashboards = data
    openDashboard(site.id)
    notify('Your event dashboard is ready. Choose a website design whenever you are ready.')
  }

  async function signOut() {
    if (!clerkClient) return
    await clerkClient.signOut({ redirectUrl: window.location.origin })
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
    if (!currentSite) return
    if (cloudMode) {
      window.open(`/e/${encodeURIComponent(currentSite.publicSlug || `event-${currentSite.id}`)}`, '_blank', 'noopener')
      return
    }
    navigate('invitation', { invitation: currentSite.id })
  }

  function saveInvitationReply(reply) {
    if (!currentSite?.draft?.sections?.rsvp) return 'RSVPs are closed for this invitation.'
    const data = { ...dashboards, [currentSite.id]: recordInvitationReply(dashboards[currentSite.id], reply) }
    if (!persistWorkspace(account, purchasedSites, data)) return cloudMode ? 'Your response could not be saved.' : 'Your response could not be saved in this browser.'
    dashboards = data
    return cloudMode ? 'Response saved to the dashboard.' : 'Response saved to the dashboard in this browser.'
  }

  async function savePublicInvitationReply(reply) {
    if (!publicInvitation || !currentSite?.publicSlug) return 'This invitation is unavailable.'
    try {
      return await savePublicRsvp(currentSite.publicSlug, reply)
    } catch (cause) {
      return cause instanceof Error ? cause.message : 'Your response could not be saved.'
    }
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
    const eventOwner = cloudMode ? account : profile
    if (!eventOwner) {
      checkoutError = 'Please sign in before creating an event.'
      return
    }
    if (!persistWorkspace(eventOwner, sites, data)) {
      checkoutError = cloudMode ? 'Your event could not be saved. Please try again.' : 'Your order could not be saved in this browser. Free up some browser storage and try again.'
      return
    }

    account = eventOwner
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
  <Storefront {selectedOccasionId} signedIn={Boolean(clerkClient?.user)} onCustomize={openEditor} onPreview={(templateId) => (previewDraft = createDraft(featuredOccasion(templateId), templateId))} onAccountAccess={requestAccountAccess} onSignOut={signOut} onBuyPlan={startWithPlan} />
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
    <DashboardShell {account} site={currentSite} sites={purchasedSites} bind:data={dashboards[currentSite.id]} onSelectSite={openDashboard} onHome={returnHome} onSignOut={signOut} onEditWebsite={openPurchasedEditor} onPreviewWebsite={previewSavedWebsite} onNotify={notify} />
  {/key}
{:else if screen === 'invitation'}
  <GuestWebsite site={currentSite} isPublic={publicInvitation} onBack={publicInvitation ? returnHome : currentSite ? () => openDashboard() : returnHome} onReply={publicInvitation ? savePublicInvitationReply : saveInvitationReply} />
{:else if screen === 'editor'}
  <EditorShell bind:draft onBack={editingPurchased ? () => openDashboard() : returnToTemplates} backLabel={editingPurchased ? 'Back to dashboard' : 'Back to templates'} onOccasionChange={changeEditorOccasion} onTemplateChange={changeEditorTemplate} onAddToCart={editingPurchased ? savePurchasedDraft : openPlans} primaryActionLabel={editingPurchased ? 'Save website' : 'Choose a plan'} showCart={false} />
{/if}

{#if previewDraft}
  <PreviewModal draft={previewDraft} onUseDesign={openEditor} onClose={() => (previewDraft = null)} />
{/if}

{#if accountAccessOpen && !cloudMode}
  <AccountAccess onClose={() => (accountAccessOpen = false)} onLogin={openSampleDashboard} />
{/if}

{#if toast || storageWarning}
  <div class="toast" role="status">{storageWarning || toast}</div>
{/if}
