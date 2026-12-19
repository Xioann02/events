import assert from 'node:assert/strict'
import test from 'node:test'
import { createDashboardData, createGift, createGuest, createSong, createTable, dashboardSummary, recordInvitationReply } from '../src/lib/dashboard-data.js'
import { getDashboardCountdown, getEventTimestamp } from '../src/lib/dashboard-countdown.js'
import { fetchMusicMetadata, parseMusicLink } from '../src/lib/music-embeds.js'
import { loadWorkspace, workspaceKey } from '../src/lib/workspace.js'

test('dashboard seed data is tied to the purchased website', () => {
  const data = createDashboardData({ title: 'Clara & Theo' })

  assert.equal(data.eventName, 'Clara & Theo')
  assert.equal(data.siteUrl, 'https://ourmoments.io/clara-and-theo')
  assert.ok(data.guests.length > 0)
  assert.ok(data.tables.length > 0)
  assert.deepEqual(data.floorPlan, { shapes: [], tableShape: 'round' })
  assert.deepEqual(data.songs, [])
})

test('a guest can update a local RSVP without duplicating a guest or retaining an invalid seat', () => {
  const data = createDashboardData({ title: 'Garden party' }, { sample: false })
  assert.deepEqual(data.guests, [])
  const reply = { name: 'Clara', contact: 'clara@example.com', party: 2, note: '', status: 'attending' }
  const first = recordInvitationReply(data, reply)
  first.guests[0].tableId = 'table-1'
  const updated = recordInvitationReply(first, { ...reply, party: 1, status: 'declined' })

  assert.equal(updated.guests.length, 1)
  assert.equal(updated.guests[0].id, first.guests[0].id)
  assert.equal(updated.guests[0].status, 'declined')
  assert.equal(updated.guests[0].tableId, '')
  assert.equal(first.guests[0].tableId, 'table-1')
})

test('legacy dashboard data migrates to its event and later events keep separate guest lists', () => {
  const account = { email: 'host@example.com' }
  const sites = [{ id: 'first', title: 'First event' }, { id: 'second', title: 'Second event' }]
  const values = new Map([
    ['ourmoments-account', JSON.stringify(account)],
    ['ourmoments-sites', JSON.stringify(sites)],
    ['ourmoments-dashboard', JSON.stringify({ guests: [{ name: 'Clara' }], tables: [{ name: 'Garden table' }] })],
  ])
  const storage = { getItem: (key) => values.get(key) ?? null }

  const migrated = loadWorkspace(storage)
  assert.equal(migrated.dashboards.first.guests[0].name, 'Clara')
  assert.equal(migrated.dashboards.first.tables[0].name, 'Garden table')
  assert.deepEqual(migrated.dashboards.second.guests, [])
  values.set(workspaceKey, JSON.stringify(migrated))
  assert.deepEqual(loadWorkspace(storage), migrated)
})

test('guest and RSVP summary uses party size', () => {
  const guests = [
    createGuest({ name: 'One', email: '', party: 2, status: 'attending' }),
    createGuest({ name: 'Two', email: '', party: 3, status: 'pending' }),
    createGuest({ name: 'Three', email: '', party: 1, status: 'declined' }),
  ]

  assert.deepEqual(dashboardSummary({ guests }), { total: 6, attending: 2, pending: 3, declined: 1 })
})

test('overview countdown uses the event date and time', () => {
  const eventTime = getEventTimestamp('2030-06-15', '17:30')
  const now = eventTime - (((2 * 24 + 3) * 60 * 60 + 4 * 60 + 5) * 1000)

  assert.deepEqual(getDashboardCountdown('2030-06-15', '17:30', now), {
    complete: false,
    label: 'Until the celebration',
    values: [
      { label: 'Days', value: 2 },
      { label: 'Hrs', value: 3 },
      { label: 'Min', value: 4 },
      { label: 'Sec', value: 5 },
    ],
  })
  assert.equal(getDashboardCountdown('', '17:30', now), null)
})

test('dashboard creators normalise form values', () => {
  assert.equal(createTable(4, 1).capacity, 2)
  const invitedGuest = createGuest({ name: '  Maya  ', email: ' maya@example.com ', party: 0, status: 'pending', invitedVia: 'email' })
  assert.equal(invitedGuest.name, 'Maya')
  assert.equal(invitedGuest.invitedVia, 'email')
  const { guest, gift, note, thanked } = createGift({ guest: '  Alex ', type: 'item', gift: '  Linen ', note: '  Thank you ' })
  assert.deepEqual({ guest, gift, note, thanked }, { guest: 'Alex', gift: 'Linen', note: 'Thank you', thanked: false })
  const moneyGift = createGift({ guest: 'Maya', type: 'money', amount: '150', currency: 'EUR', gift: '', note: '' })
  assert.equal(moneyGift.amount, '150')
  assert.equal(moneyGift.gift, '')
  assert.deepEqual(
    (({ name, link, type }) => ({ name, link, type }))(createSong({ name: '  At Last  ', link: '  https://example.com/song  ', type: 'first-dance' })),
    { name: 'At Last', link: 'https://example.com/song', type: 'first-dance' },
  )
  assert.equal(createSong({ name: 'Parents', link: '', type: 'parent-dance' }).type, 'parent-dance')
  assert.equal(createSong({ name: 'Cake', link: '', type: 'cake-cutting' }).type, 'cake-cutting')
})

test('music links use official non-autoplay embeds for songs and playlists', () => {
  const spotify = parseMusicLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')
  assert.equal(spotify.platform, 'spotify')
  assert.equal(spotify.kind, 'playlist')
  assert.match(spotify.embedUrl, /^https:\/\/open\.spotify\.com\/embed\/playlist\//)

  const apple = parseMusicLink('https://music.apple.com/us/album/example/id123456789?i=123456790')
  assert.equal(apple.platform, 'apple')
  assert.equal(apple.kind, 'track')
  assert.equal(new URL(apple.embedUrl).hostname, 'embed.music.apple.com')

  const cyprusApple = parseMusicLink('https://music.apple.com/cy/album/oh-my-my/1498261483?i=1498261484')
  assert.equal(cyprusApple.platform, 'apple')
  assert.equal(cyprusApple.kind, 'track')

  const youtube = parseMusicLink('https://music.youtube.com/playlist?list=PL123_example')
  assert.equal(youtube.platform, 'youtube')
  assert.equal(youtube.kind, 'playlist')
  assert.match(youtube.embedUrl, /autoplay=0/)
  assert.equal(parseMusicLink('https://example.com/song'), null)
})

test('music metadata normalises provider titles for table rows', async () => {
  const spotify = await fetchMusicMetadata('https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl', async () => ({ ok: true, json: async () => ({ title: 'Cut To The Feeling', thumbnail_url: 'cover.jpg' }) }))
  assert.equal(spotify.title, 'Cut To The Feeling')

  const apple = await fetchMusicMetadata('https://music.apple.com/cy/album/oh-my-my/1498261483?i=1498261484', async (url) => {
    assert.match(url, /id=1498261484/)
    return { ok: true, json: async () => ({ results: [{ trackId: 1498261484, trackName: 'Oh My My', artistName: 'Blue October' }] }) }
  })
  assert.deepEqual({ title: apple.title, artist: apple.artist }, { title: 'Oh My My', artist: 'Blue October' })
})
