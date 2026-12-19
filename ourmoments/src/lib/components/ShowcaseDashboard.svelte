<script>
  import { onMount } from 'svelte'
  import DashboardShell from './DashboardShell.svelte'
  import { createDashboardData, createGuest } from '../dashboard-data.js'
  import { createShowcaseSite, demoMessage } from '../showcase-demo.js'

  const origin = window.location.origin
  const account = { firstName: 'Alex', lastName: 'Taylor', email: 'alex@example.com' }
  const site = createShowcaseSite()
  const replyId = 'showcase-guest-rsvp'
  let data = $state(createDashboardData(site))
  let toast = $state('')
  let toastTimer

  function showGuestWebsite() {
    window.parent.postMessage({ type: demoMessage.website }, origin)
  }

  function notify(message) {
    toast = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast = ''), 3000)
  }

  function receiveReply(event) {
    if (event.origin !== origin || event.source !== window.parent || event.data?.type !== demoMessage.rsvp) return

    const { name, party, note, status } = event.data
    if (typeof name !== 'string' || !name.trim() || !['attending', 'declined'].includes(status)) return

    const existing = data.guests.find((guest) => guest.id === replyId)
    const size = Number.isInteger(party) ? Math.min(10, Math.max(1, party)) : 1
    const guest = {
      ...createGuest({
        name: name.slice(0, 80),
        email: '',
        party: size,
        status,
        note: typeof note === 'string' ? note.slice(0, 500) : '',
      }),
      id: replyId,
      tableId: existing?.status === status && status === 'attending' && existing.party === size ? existing.tableId : '',
    }

    data = {
      ...data,
      guests: [...data.guests.filter((item) => item.id !== replyId), guest],
      activity: [
        { id: replyId, text: `${guest.name} ${status === 'attending' ? 'confirmed attendance' : 'declined the invitation'}`, time: 'Just now', tone: status === 'attending' ? 'positive' : 'neutral' },
        ...data.activity.filter((item) => item.id !== replyId),
      ],
    }
    notify('New RSVP from the demo guest website.')
  }

  onMount(() => {
    window.addEventListener('message', receiveReply)
    window.parent.postMessage({ type: demoMessage.ready }, origin)
    return () => {
      window.removeEventListener('message', receiveReply)
      clearTimeout(toastTimer)
    }
  })
</script>

<DashboardShell {account} {site} bind:data onHome={showGuestWebsite} onViewDemoWebsite={showGuestWebsite} onNotify={notify} />
{#if toast}<div class="toast" role="status">{toast}</div>{/if}
