import { createDashboardData } from './dashboard-data.js'

export const workspaceKey = 'ourmoments-workspace'
export const draftKey = (id) => `ourmoments-draft-${id}`

export function readStorage(storage, key) {
  try {
    return JSON.parse(storage.getItem(key))
  } catch {
    return null
  }
}

export function loadWorkspace(storage = globalThis.localStorage) {
  const saved = readStorage(storage, workspaceKey)
  const account = saved?.account ?? readStorage(storage, 'ourmoments-account')
  const storedSites = saved?.sites ?? readStorage(storage, 'ourmoments-sites')
  const sites = Array.isArray(storedSites) ? storedSites.filter((site) => site?.id) : []
  const legacyDashboard = saved ? null : readStorage(storage, 'ourmoments-dashboard')
  const dashboards = Object.fromEntries(sites.map((site, index) => {
    const previous = saved?.dashboards?.[site.id] ?? (index === 0 ? legacyDashboard : null)
    const base = createDashboardData(site, { sample: false })
    const data = { ...base, ...previous, eventName: site.title || base.eventName }
    data.guests = (data.guests ?? []).map((guest) => ({ phone: '', note: '', attended: null, ...guest }))
    data.gifts = (data.gifts ?? []).map((gift) => ({
      type: gift.isMoney || gift.amount ? 'money' : 'item',
      amount: '',
      currency: 'EUR',
      guestId: data.guests.find((guest) => guest.name === gift.guest)?.id ?? '',
      ...gift,
    }))
    return [site.id, data]
  }))
  return { account, sites, dashboards }
}
