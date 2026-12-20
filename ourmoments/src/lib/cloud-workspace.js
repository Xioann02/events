import { clerkProfile } from './auth/clerk.js'
import { recordInvitationReply } from './dashboard-data.js'

const apiOrigin = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '')

export function cloudWorkspaceEnabled() {
  return import.meta.env.VITE_CLOUDFLARE_API === 'true'
}

async function cloudFetch(clerk, path, options = {}) {
  const token = await clerk?.session?.getToken()
  if (!token) throw new Error('Sign in is required to access your workspace.')

  const response = await fetch(`${apiOrigin}${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.error || 'Your workspace could not be synced.')
  }

  return response.json()
}

export async function loadCloudWorkspace(clerk) {
  const payload = await cloudFetch(clerk, '/api/events')
  const entries = Array.isArray(payload.events) ? payload.events : []

  return {
    account: payload.user || clerkProfile(clerk.user),
    sites: entries.map((entry) => entry.site).filter(Boolean),
    dashboards: Object.fromEntries(entries.filter((entry) => entry.site?.id).map((entry) => [
      entry.site.id,
      (entry.replies || []).reduce((dashboard, reply) => recordInvitationReply(dashboard, reply), entry.dashboard || {}),
    ])),
  }
}

export async function saveCloudWorkspace(clerk, sites, dashboards) {
  await Promise.all(sites.map((site) => cloudFetch(clerk, `/api/events/${encodeURIComponent(site.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ site, dashboard: dashboards[site.id] || {} }),
  })))
}

export async function loadPublicInvitation(slug) {
  const response = await fetch(`${apiOrigin}/api/public/events/${encodeURIComponent(slug)}`)
  if (!response.ok) throw new Error('This invitation is unavailable.')
  return response.json()
}

export async function savePublicRsvp(slug, reply) {
  const response = await fetch(`${apiOrigin}/api/public/events/${encodeURIComponent(slug)}/rsvps`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(reply),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || 'Your response could not be saved.')
  return payload.message || 'Thank you — your response has been saved.'
}
