import { createClerkClient } from '@clerk/backend'

export interface Env {
  ASSETS: Fetcher
  DB: D1Database
  EVENT_MEDIA: R2Bucket
  APP_ORIGIN: string
  CLERK_SECRET_KEY: string
  CLERK_PUBLISHABLE_KEY: string
  CLERK_JWT_KEY?: string
}

type StoredEvent = {
  id: string
  owner_clerk_id: string
  site_json: string
  dashboard_json: string
}

type StoredAsset = {
  id: string
  r2_key: string
  content_type: string
  file_name: string
}

type StoredRsvp = {
  name: string
  contact: string
  party_size: number
  note: string
  status: 'attending' | 'declined'
}

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
const eventIdPattern = /^[a-zA-Z0-9_-]{1,120}$/
const maxWorkspaceBytes = 750_000
const maxImageBytes = 10 * 1024 * 1024
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])

function corsHeaders(request: Request, env: Env) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== env.APP_ORIGIN) return {}

  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    vary: 'origin',
  }
}

function response(data: unknown, request: Request, env: Env, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...jsonHeaders, ...corsHeaders(request, env) } })
}

function error(message: string, request: Request, env: Env, status = 400) {
  return response({ error: message }, request, env, status)
}

function empty(request: Request, env: Env) {
  return new Response(null, { status: 204, headers: corsHeaders(request, env) })
}

function safeJson(value: string, fallback: Record<string, never> | unknown[] = {}) {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-').slice(0, 120) || 'upload'
}

function extensionFor(type: string) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' }[type] || 'bin'
}

function publicSlug(id: string) {
  return `event-${id}`.slice(0, 160)
}

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function syncUser(env: Env, clerk: ReturnType<typeof createClerkClient>, userId: string) {
  const clerkUser = await clerk.users.getUser(userId)
  const user = {
    id: clerkUser.id,
    email: clerkUser.primaryEmailAddress?.emailAddress || '',
    firstName: clerkUser.firstName || clerkUser.username || 'Host',
    lastName: clerkUser.lastName || '',
    imageUrl: clerkUser.imageUrl || null,
  }

  await env.DB.prepare(`
    INSERT INTO users (clerk_user_id, email, first_name, last_name, image_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(clerk_user_id) DO UPDATE SET
      email = excluded.email,
      first_name = excluded.first_name,
      last_name = excluded.last_name,
      image_url = excluded.image_url,
      updated_at = excluded.updated_at
  `).bind(user.id, user.email, user.firstName, user.lastName, user.imageUrl, new Date().toISOString(), new Date().toISOString()).run()

  return user
}

async function requireUser(request: Request, env: Env) {
  const clerk = createClerkClient({
    secretKey: env.CLERK_SECRET_KEY,
    publishableKey: env.CLERK_PUBLISHABLE_KEY,
    ...(env.CLERK_JWT_KEY ? { jwtKey: env.CLERK_JWT_KEY } : {}),
  })
  const state = await clerk.authenticateRequest(request, { acceptsToken: 'session_token' })
  if (!state.isAuthenticated) return null

  const { userId } = state.toAuth()
  if (!userId) return null
  const user = await syncUser(env, clerk, userId)
  return { userId, user, clerk }
}

async function parseWorkspace(request: Request) {
  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > maxWorkspaceBytes) throw new Error('Workspace payload is too large.')

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxWorkspaceBytes) throw new Error('Workspace payload is too large.')
  const body = JSON.parse(text)
  const site = body?.site

  if (!site || typeof site !== 'object' || !eventIdPattern.test(String(site.id || ''))) {
    throw new Error('A valid event id is required.')
  }
  if (typeof site.title !== 'string' || !site.title.trim()) {
    throw new Error('An event title is required.')
  }

  return { site, dashboard: body.dashboard && typeof body.dashboard === 'object' ? body.dashboard : {} }
}

async function getOwnedEvent(env: Env, eventId: string, userId: string) {
  return env.DB.prepare('SELECT id, owner_clerk_id, site_json, dashboard_json FROM events WHERE id = ? AND owner_clerk_id = ? AND deleted_at IS NULL')
    .bind(eventId, userId)
    .first<StoredEvent>()
}

async function repliesForEvent(env: Env, eventId: string) {
  const { results = [] } = await env.DB.prepare('SELECT name, contact, party_size, note, status FROM rsvp_responses WHERE event_id = ? ORDER BY updated_at ASC')
    .bind(eventId)
    .all<StoredRsvp>()
  return results.map((reply) => ({
    name: reply.name,
    contact: reply.contact,
    party: reply.party_size,
    note: reply.note,
    status: reply.status,
  }))
}

function dashboardString(value: unknown) {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function dashboardInteger(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback
}

function dashboardBoolean(value: unknown) {
  return value ? 1 : 0
}

function dashboardItems(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object') : []
}

function dashboardItemId(item: Record<string, unknown>, prefix: string, index: number) {
  const value = dashboardString(item.id).slice(0, 180)
  return value || `${prefix}-${index}`
}

async function replaceDashboardRows(env: Env, table: string, eventId: string, inserts: D1PreparedStatement[]) {
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM ${table} WHERE event_id = ?`).bind(eventId),
    ...inserts,
  ])
}

async function syncDashboardTables(env: Env, eventId: string, dashboardValue: unknown, now: string) {
  const dashboard = dashboardValue && typeof dashboardValue === 'object' ? dashboardValue as Record<string, unknown> : {}
  const notes = dashboard.notesCalendar && typeof dashboard.notesCalendar === 'object'
    ? dashboard.notesCalendar as Record<string, unknown>
    : {}
  const floorPlan = dashboard.floorPlan && typeof dashboard.floorPlan === 'object'
    ? dashboard.floorPlan as Record<string, unknown>
    : {}

  const guests = dashboardItems(dashboard.guests).map((guest, index) => env.DB.prepare(`
    INSERT INTO event_guests (id, event_id, name, email, phone, adults, children, party_size, rsvp_status, invited_via, invited_at, attended, note, seating_table_id, meal, invitation_reply, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(guest, 'guest', index), eventId, dashboardString(guest.name), dashboardString(guest.email), dashboardString(guest.phone),
    Math.max(0, dashboardInteger(guest.adults, dashboardInteger(guest.party, 1))), Math.max(0, dashboardInteger(guest.children)),
    Math.max(1, dashboardInteger(guest.party, 1)), ['attending', 'declined'].includes(dashboardString(guest.status)) ? dashboardString(guest.status) : 'pending',
    dashboardString(guest.invitedVia), dashboardString(guest.invitedAt), guest.attended == null ? null : dashboardBoolean(guest.attended),
    dashboardString(guest.note), dashboardString(guest.tableId), dashboardString(guest.meal), dashboardBoolean(guest.invitationReply), index, now,
  ))

  const tables = dashboardItems(dashboard.tables).map((table, index) => env.DB.prepare(`
    INSERT INTO seating_tables (id, event_id, name, capacity, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?)
  `).bind(dashboardItemId(table, 'table', index), eventId, dashboardString(table.name), Math.max(1, dashboardInteger(table.capacity, 8)), index, now))

  const shapes = dashboardItems(floorPlan.shapes).map((shape, index) => env.DB.prepare(`
    INSERT INTO floor_plan_shapes (id, event_id, shape_type, label, shape_json, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(dashboardItemId(shape, 'shape', index), eventId, dashboardString(shape.type), dashboardString(shape.label), JSON.stringify(shape), index, now))

  const vendors = dashboardItems(dashboard.vendors).map((vendor, index) => env.DB.prepare(`
    INSERT INTO vendors (id, event_id, name, category, contact_name, email, phone, website, cost, deposit, status, note, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(vendor, 'vendor', index), eventId, dashboardString(vendor.name), dashboardString(vendor.category) || 'Other', dashboardString(vendor.contact),
    dashboardString(vendor.email), dashboardString(vendor.phone), dashboardString(vendor.website), dashboardString(vendor.cost), dashboardString(vendor.deposit),
    dashboardString(vendor.status) || 'researching', dashboardString(vendor.note), index, now,
  ))

  const songs = dashboardItems(dashboard.songs).map((song, index) => env.DB.prepare(`
    INSERT INTO music_items (id, event_id, name, link, platform, content_type, moment_type, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(song, 'song', index), eventId, dashboardString(song.name), dashboardString(song.link), dashboardString(song.platform),
    dashboardString(song.contentType), dashboardString(song.type) || 'other', index, now,
  ))

  const gifts = dashboardItems(dashboard.gifts).map((gift, index) => env.DB.prepare(`
    INSERT INTO gifts (id, event_id, guest_id, guest_name, gift_type, amount, currency, gift_name, note, thanked, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(gift, 'gift', index), eventId, dashboardString(gift.guestId), dashboardString(gift.guest), gift.type === 'item' ? 'item' : 'money',
    dashboardString(gift.amount), dashboardString(gift.currency) || 'EUR', dashboardString(gift.gift), dashboardString(gift.note), dashboardBoolean(gift.thanked), index, now,
  ))

  const messages = dashboardItems(dashboard.messages).map((message, index) => env.DB.prepare(`
    INSERT INTO event_messages (id, event_id, guest_id, recipient_name, email, phone, message, sent_at, direction, channel, is_read, sort_order, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(message, 'message', index), eventId, dashboardString(message.guestId), dashboardString(message.name), dashboardString(message.email),
    dashboardString(message.phone), dashboardString(message.message), dashboardString(message.sentAt), message.direction === 'sent' ? 'sent' : 'received',
    dashboardString(message.channel) || 'website', dashboardBoolean(message.read), index, now,
  ))

  const photos = dashboardItems(dashboard.photos).map((photo, index) => env.DB.prepare(`
    INSERT INTO dashboard_photos (id, event_id, title, uploader, asset_ref, status, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(photo, 'photo', index), eventId, dashboardString(photo.title), dashboardString(photo.uploader), dashboardString(photo.asset),
    photo.status === 'approved' ? 'approved' : 'pending', index, now,
  ))

  const calendarEvents = dashboardItems(notes.events).map((calendarEvent, index) => env.DB.prepare(`
    INSERT INTO calendar_events (id, event_id, event_date, event_time, title, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(calendarEvent, 'calendar-event', index), eventId, dashboardString(calendarEvent.date), dashboardString(calendarEvent.time),
    dashboardString(calendarEvent.title), index, now,
  ))

  const dailyNotes = notes.dailyNotes && typeof notes.dailyNotes === 'object'
    ? Object.entries(notes.dailyNotes as Record<string, unknown>).filter(([, content]) => dashboardString(content).trim()).map(([date, content]) => env.DB.prepare(`
      INSERT INTO daily_notes (event_id, note_date, content, updated_at) VALUES (?, ?, ?, ?)
    `).bind(eventId, date, dashboardString(content), now))
    : []

  const generalNotes = dashboardItems(notes.generalNotes).map((note, index) => env.DB.prepare(`
    INSERT INTO general_notes (id, event_id, title, content, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?)
  `).bind(dashboardItemId(note, 'note', index), eventId, dashboardString(note.title), dashboardString(note.content), index, now))

  const activity = dashboardItems(dashboard.activity).map((item, index) => env.DB.prepare(`
    INSERT INTO dashboard_activity (id, event_id, activity_text, activity_time, tone, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    dashboardItemId(item, 'activity', index), eventId, dashboardString(item.text), dashboardString(item.time), dashboardString(item.tone) || 'neutral', index, now,
  ))

  await replaceDashboardRows(env, 'event_guests', eventId, guests)
  await replaceDashboardRows(env, 'seating_tables', eventId, tables)
  await replaceDashboardRows(env, 'floor_plan_shapes', eventId, shapes)
  await replaceDashboardRows(env, 'vendors', eventId, vendors)
  await replaceDashboardRows(env, 'music_items', eventId, songs)
  await replaceDashboardRows(env, 'gifts', eventId, gifts)
  await replaceDashboardRows(env, 'event_messages', eventId, messages)
  await replaceDashboardRows(env, 'dashboard_photos', eventId, photos)
  await replaceDashboardRows(env, 'calendar_events', eventId, calendarEvents)
  await replaceDashboardRows(env, 'daily_notes', eventId, dailyNotes)
  await replaceDashboardRows(env, 'general_notes', eventId, generalNotes)
  await replaceDashboardRows(env, 'dashboard_activity', eventId, activity)

  await env.DB.prepare(`
    INSERT INTO dashboard_settings (event_id, site_url, published, table_shape, floor_width, floor_height, vendor_example_added, fixed_notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_id) DO UPDATE SET
      site_url = excluded.site_url,
      published = excluded.published,
      table_shape = excluded.table_shape,
      floor_width = excluded.floor_width,
      floor_height = excluded.floor_height,
      vendor_example_added = excluded.vendor_example_added,
      fixed_notes = excluded.fixed_notes,
      updated_at = excluded.updated_at
  `).bind(
    eventId, dashboardString(dashboard.siteUrl), dashboardBoolean(dashboard.published), floorPlan.tableShape === 'rectangle' ? 'rectangle' : 'round',
    floorPlan.width == null ? null : dashboardInteger(floorPlan.width), floorPlan.height == null ? null : dashboardInteger(floorPlan.height),
    dashboardBoolean(dashboard.vendorExampleAdded), dashboardString(notes.fixedNotes), now,
  ).run()
}

async function handleEvents(request: Request, env: Env, userId: string, user: Awaited<ReturnType<typeof syncUser>>, url: URL) {
  const parts = url.pathname.split('/').filter(Boolean)
  const eventId = parts[2]

  if (request.method === 'GET' && !eventId) {
    const { results = [] } = await env.DB.prepare('SELECT id, site_json, dashboard_json FROM events WHERE owner_clerk_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC')
      .bind(userId)
      .all<Pick<StoredEvent, 'id' | 'site_json' | 'dashboard_json'>>()
    const events = await Promise.all(results.map(async (event) => ({
      site: safeJson(event.site_json),
      dashboard: safeJson(event.dashboard_json),
      replies: await repliesForEvent(env, event.id),
    })))
    return response({ user, events }, request, env)
  }

  if (!eventId || !eventIdPattern.test(eventId)) return error('Event not found.', request, env, 404)

  if (parts.length === 3 && request.method === 'PUT') {
    let workspace: Awaited<ReturnType<typeof parseWorkspace>>
    try {
      workspace = await parseWorkspace(request)
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : 'Invalid workspace data.', request, env)
    }
    if (workspace.site.id !== eventId) return error('The event id cannot be changed.', request, env)

    const existing = await env.DB.prepare('SELECT id, owner_clerk_id FROM events WHERE id = ?').bind(eventId).first<Pick<StoredEvent, 'id' | 'owner_clerk_id'>>()
    if (existing && existing.owner_clerk_id !== userId) return error('Event not found.', request, env, 404)

    const now = new Date().toISOString()
    const planId = typeof workspace.site.planId === 'string' ? workspace.site.planId : null
    await env.DB.prepare(`
      INSERT INTO events (id, owner_clerk_id, public_slug, plan_id, title, site_json, dashboard_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        site_json = excluded.site_json,
        dashboard_json = excluded.dashboard_json,
        plan_id = excluded.plan_id,
        title = excluded.title,
        updated_at = excluded.updated_at
    `).bind(eventId, userId, publicSlug(eventId), planId, workspace.site.title.trim().slice(0, 200), JSON.stringify(workspace.site), JSON.stringify(workspace.dashboard), now, now).run()

    await syncDashboardTables(env, eventId, workspace.dashboard, now)

    return response({ event: { id: eventId, updatedAt: now } }, request, env)
  }

  if (parts[3] === 'assets') return handleAssets(request, env, userId, eventId, parts[4])
  return error('Event not found.', request, env, 404)
}

async function parsePublicReply(request: Request) {
  const declaredLength = Number(request.headers.get('content-length') || 0)
  if (declaredLength > 20_000) throw new Error('Response is too large.')
  const body = await request.json()
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : ''
  const contact = typeof body?.contact === 'string' ? body.contact.trim().slice(0, 160) : ''
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 500) : ''
  const status = body?.status === 'declined' ? 'declined' : body?.status === 'attending' ? 'attending' : ''
  const party = Number(body?.party)
  if (!name || !contact || !status || !Number.isInteger(party) || party < 1 || party > 12) {
    throw new Error('Enter a name, contact details, attendance and a valid party size.')
  }
  return { name, contact, note, status, party }
}

async function limitPublicRsvp(request: Request, env: Env, eventId: string) {
  const clientId = request.headers.get('cf-connecting-ip') || 'unknown'
  const rateKey = `${eventId}:${await digest(clientId)}`
  const now = new Date().toISOString()
  const expiresAt = new Date(Date.now() + 60_000).toISOString()
  const row = await env.DB.prepare(`
    INSERT INTO public_rate_limits (rate_key, request_count, expires_at)
    VALUES (?, 1, ?)
    ON CONFLICT(rate_key) DO UPDATE SET
      request_count = CASE WHEN public_rate_limits.expires_at <= ? THEN 1 ELSE public_rate_limits.request_count + 1 END,
      expires_at = CASE WHEN public_rate_limits.expires_at <= ? THEN excluded.expires_at ELSE public_rate_limits.expires_at END
    RETURNING request_count
  `).bind(rateKey, expiresAt, now, now).first<{ request_count: number }>()
  return (row?.request_count || 1) <= 8
}

async function handlePublicEvent(request: Request, env: Env, url: URL) {
  const parts = url.pathname.split('/').filter(Boolean)
  const slug = parts[3]
  if (!slug || !eventIdPattern.test(slug)) return error('Invitation not found.', request, env, 404)

  const event = await env.DB.prepare('SELECT id, public_slug, site_json FROM events WHERE public_slug = ? AND deleted_at IS NULL')
    .bind(slug)
    .first<{ id: string, public_slug: string, site_json: string }>()
  if (!event) return error('Invitation not found.', request, env, 404)

  if (request.method === 'GET' && parts.length === 4) {
    const site = safeJson(event.site_json)
    return response({ site: { ...(site as Record<string, unknown>), publicSlug: event.public_slug } }, request, env)
  }

  if (request.method === 'POST' && parts.length === 5 && parts[4] === 'rsvps') {
    const site = safeJson(event.site_json) as { draft?: { sections?: Record<string, boolean> } }
    if (site.draft?.sections?.rsvp === false) return error('RSVPs are closed for this invitation.', request, env, 403)
    if (!await limitPublicRsvp(request, env, event.id)) return error('Please wait a moment before trying again.', request, env, 429)

    let reply: Awaited<ReturnType<typeof parsePublicReply>>
    try {
      reply = await parsePublicReply(request)
    } catch (cause) {
      return error(cause instanceof Error ? cause.message : 'Invalid RSVP.', request, env)
    }

    const now = new Date().toISOString()
    const responseKey = await digest(`${event.id}:${reply.contact.toLowerCase()}`)
    await env.DB.prepare(`
      INSERT INTO rsvp_responses (id, event_id, response_key, name, contact, party_size, note, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(event_id, response_key) DO UPDATE SET
        name = excluded.name,
        party_size = excluded.party_size,
        note = excluded.note,
        status = excluded.status,
        updated_at = excluded.updated_at
    `).bind(crypto.randomUUID(), event.id, responseKey, reply.name, reply.contact, reply.party, reply.note, reply.status, now, now).run()
    return response({ message: 'Thank you — your response has been saved.' }, request, env)
  }

  return error('Invitation not found.', request, env, 404)
}

async function handleAssets(request: Request, env: Env, userId: string, eventId: string, assetId?: string) {
  const event = await getOwnedEvent(env, eventId, userId)
  if (!event) return error('Event not found.', request, env, 404)

  if (request.method === 'POST' && !assetId) {
    const declaredLength = Number(request.headers.get('content-length') || 0)
    if (declaredLength > maxImageBytes + 100_000) return error('Image files must be 10 MB or smaller.', request, env, 413)

    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File) || !imageTypes.has(file.type)) return error('Upload a JPEG, PNG, WebP, or AVIF image.', request, env)
    if (file.size > maxImageBytes) return error('Image files must be 10 MB or smaller.', request, env, 413)

    const id = crypto.randomUUID()
    const key = `accounts/${encodeURIComponent(userId)}/events/${encodeURIComponent(eventId)}/assets/${id}.${extensionFor(file.type)}`
    const now = new Date().toISOString()
    await env.EVENT_MEDIA.put(key, file.stream(), {
      httpMetadata: { contentType: file.type },
      customMetadata: { eventId, ownerId: userId, assetId: id },
    })
    await env.DB.prepare('INSERT INTO event_assets (id, event_id, owner_clerk_id, r2_key, file_name, content_type, byte_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, eventId, userId, key, safeFileName(file.name), file.type, file.size, now).run()

    return response({ asset: { id, name: safeFileName(file.name), url: `/api/events/${eventId}/assets/${id}` } }, request, env, 201)
  }

  if (!assetId || !eventIdPattern.test(assetId)) return error('Asset not found.', request, env, 404)
  const asset = await env.DB.prepare('SELECT id, r2_key, content_type, file_name FROM event_assets WHERE id = ? AND event_id = ? AND owner_clerk_id = ?')
    .bind(assetId, eventId, userId)
    .first<StoredAsset>()
  if (!asset) return error('Asset not found.', request, env, 404)

  if (request.method === 'GET') {
    const object = await env.EVENT_MEDIA.get(asset.r2_key)
    if (!object) return error('Asset not found.', request, env, 404)
    return new Response(object.body, {
      headers: {
        'content-type': object.httpMetadata?.contentType || asset.content_type,
        'content-disposition': `inline; filename="${safeFileName(asset.file_name)}"`,
        'cache-control': 'private, no-store',
        ...corsHeaders(request, env),
      },
    })
  }

  if (request.method === 'DELETE') {
    await env.EVENT_MEDIA.delete(asset.r2_key)
    await env.DB.prepare('DELETE FROM event_assets WHERE id = ? AND event_id = ? AND owner_clerk_id = ?').bind(assetId, eventId, userId).run()
    return empty(request, env)
  }

  return error('Asset not found.', request, env, 404)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') return empty(request, env)
    if (url.pathname === '/api/health') return response({ ok: true }, request, env)

    try {
      if (url.pathname.startsWith('/api/public/events/')) return handlePublicEvent(request, env, url)
      const identity = await requireUser(request, env)
      if (!identity) return error('Authentication is required.', request, env, 401)
      if (url.pathname.startsWith('/api/events')) return handleEvents(request, env, identity.userId, identity.user, url)
      return error('Not found.', request, env, 404)
    } catch (cause) {
      console.error('API request failed', cause)
      return error('The request could not be completed.', request, env, 500)
    }
  },
}
