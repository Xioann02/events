function id(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function createDashboardData(site, { sample = true } = {}) {
  const title = site?.title || 'Your celebration'
  const floorPlan = { shapes: [], tableShape: 'round' }
  const notesCalendar = { events: [], dailyNotes: {}, fixedNotes: '', generalNotes: [] }
  if (!sample) {
    return { eventName: title, floorPlan, notesCalendar, guests: [], tables: [], gifts: [], photos: [], messages: [], songs: [], vendors: [], activity: [] }
  }
  const guests = [
    { id: id('guest'), name: 'Elena Marin', email: 'elena@example.com', phone: '+357 99 123456', party: 2, status: 'attending', invitedVia: 'whatsapp', attended: true, note: 'Travelling with partner.', tableId: 'table-1', meal: 'Vegetarian' },
    { id: id('guest'), name: 'Marcus Cole', email: 'marcus@example.com', phone: '+357 96 234567', party: 1, status: 'attending', invitedVia: 'email', attended: true, note: '', tableId: 'table-1', meal: 'Chicken' },
    { id: id('guest'), name: 'Amelia Hart', email: 'amelia@example.com', phone: '', party: 2, status: 'pending', invitedVia: 'email', attended: null, note: 'Follow up next week.', tableId: '', meal: '' },
    { id: id('guest'), name: 'Theo James', email: 'theo@example.com', phone: '+357 97 345678', party: 1, status: 'attending', invitedVia: 'sms', attended: null, note: '', tableId: 'table-2', meal: 'Beef' },
    { id: id('guest'), name: 'Maya Lewis', email: 'maya@example.com', phone: '', party: 1, status: 'declined', invitedVia: 'email', attended: false, note: 'Sending her wishes.', tableId: '', meal: '' },
    { id: id('guest'), name: 'Noah Bennett', email: 'noah@example.com', phone: '+357 95 456789', party: 2, status: 'attending', invitedVia: 'viber', attended: null, note: '', tableId: 'table-2', meal: 'Fish' },
    { id: id('guest'), name: 'Emma Bennett', email: 'emma@example.com', phone: '', party: 1, status: 'pending', invitedVia: '', attended: null, note: '', tableId: '', meal: '' },
    { id: id('guest'), name: 'Alex Reed', email: 'alex@example.com', phone: '+357 94 567890', party: 2, status: 'attending', invitedVia: 'whatsapp', attended: true, note: '', tableId: 'table-3', meal: 'Vegetarian' },
  ]

  const guestId = (name) => guests.find((guest) => guest.name === name)?.id ?? ''

  return {
    eventName: title,
    siteUrl: `https://ourmoments.io/${slugify(title) || 'your-event'}`,
    published: true,
    tables: [
      { id: 'table-1', name: 'Table 1', capacity: 8 },
      { id: 'table-2', name: 'Table 2', capacity: 8 },
      { id: 'table-3', name: 'Table 3', capacity: 6 },
    ],
    floorPlan,
    notesCalendar,
    songs: [],
    vendors: [createSampleVendor()],
    vendorExampleAdded: true,
    messages: [
      createSampleMessage(guests[0]),
      { id: id('message'), guestId: guestId('Marcus Cole'), name: 'Marcus Cole', email: 'marcus@example.com', phone: '+357 96 234567', message: 'Thank you for the invitation. Looking forward to the big day!', sentAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(), direction: 'received', channel: 'website', read: true },
    ],
    guests,
    gifts: [
      { id: id('gift'), guestId: guestId('Elena Marin'), guest: 'Elena Marin', type: 'item', amount: '', currency: 'EUR', gift: 'Handmade ceramic serving bowl', note: 'For all the dinners ahead.', thanked: true },
      { id: id('gift'), guestId: guestId('Marcus Cole'), guest: 'Marcus Cole', type: 'money', amount: '200', currency: 'EUR', gift: '', note: 'For the weekend away.', thanked: false },
      { id: id('gift'), guestId: guestId('Theo James'), guest: 'Theo James', type: 'item', amount: '', currency: 'EUR', gift: 'Linen table set', note: 'For your first Sunday lunch.', thanked: false },
    ],
    photos: [
      { id: id('photo'), title: 'The two of you', uploader: 'You', asset: 'couple', status: 'approved' },
      { id: id('photo'), title: 'Dinner details', uploader: 'Elena', asset: 'table', status: 'approved' },
      { id: id('photo'), title: 'A quiet detail', uploader: 'Marcus', asset: 'still-life', status: 'pending' },
    ],
    activity: [
      { id: id('activity'), text: 'Elena Marin confirmed attendance', time: '12 minutes ago', tone: 'positive' },
      { id: id('activity'), text: 'Marcus uploaded a photo', time: '1 hour ago', tone: 'neutral' },
      { id: id('activity'), text: 'Amelia opened the invitation', time: 'Yesterday', tone: 'neutral' },
    ],
  }
}

export function createSampleMessage(guest = {}) {
  return {
    id: id('message'),
    guestId: guest.id ?? '',
    name: guest.name || 'Elena Marin',
    email: guest.email || 'elena@example.com',
    phone: guest.phone || '+357 99 123456',
    message: 'We are so excited to celebrate with you. Everything looks beautiful!',
    sentAt: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    direction: 'received',
    channel: 'website',
    read: false,
  }
}

export function createGuest(values) {
  const adults = Math.max(1, Number(values.adults ?? values.party) || 1)
  const children = Math.max(0, Number(values.children) || 0)
  return {
    id: id('guest'),
    name: values.name.trim(),
    email: values.email.trim(),
    phone: values.phone?.trim() ?? '',
    adults,
    children,
    party: adults + children,
    status: values.status || 'pending',
    invitedVia: values.invitedVia || '',
    invitedAt: values.invitedAt || '',
    attended: null,
    note: values.note?.trim() ?? '',
    tableId: '',
    meal: values.meal?.trim() ?? '',
  }
}

export function recordInvitationReply(data, { name, contact, party, note, status }) {
  const email = contact.includes('@') ? contact : ''
  const phone = email ? '' : contact
  const existing = data.guests.find((guest) => (
    email && guest.email?.toLowerCase() === email.toLowerCase()
    || phone && guest.phone === phone
    || !contact && guest.invitationReply && !guest.email && !guest.phone && guest.name.toLowerCase() === name.toLowerCase()
  ))
  const reply = createGuest({ name, email, phone, party, note, status })
  const guest = existing ? {
    ...existing,
    name: reply.name,
    adults: reply.adults,
    children: reply.children,
    party: reply.party,
    status,
    note: note || existing.note,
    tableId: status === 'attending' && reply.party === existing.party ? existing.tableId : '',
    invitationReply: true,
  } : { ...reply, invitationReply: true }
  return {
    ...data,
    guests: existing ? data.guests.map((item) => item.id === guest.id ? guest : item) : [...data.guests, guest],
    activity: [{ id: id('activity'), text: `${guest.name} ${status === 'attending' ? 'confirmed attendance' : 'declined the invitation'}`, time: 'Just now', tone: status === 'attending' ? 'positive' : 'neutral' }, ...data.activity],
  }
}

export function createTable(number, capacity = 8) {
  return { id: id('table'), name: `Table ${number}`, capacity: Math.max(2, Number(capacity) || 8) }
}

export function createGift(values) {
  return {
    id: id('gift'),
    guestId: values.guestId || '',
    guest: values.guest.trim(),
    type: values.type === 'item' ? 'item' : 'money',
    amount: values.type === 'money' ? String(values.amount ?? '').trim() : '',
    currency: values.currency || 'EUR',
    gift: values.type === 'item' ? values.gift.trim() : '',
    note: values.note.trim(),
    thanked: false,
  }
}

export function createVendor(values) {
  return {
    id: id('vendor'),
    name: values.name.trim(),
    category: values.category || 'Other',
    contact: values.contact?.trim() ?? '',
    email: values.email?.trim() ?? '',
    phone: values.phone?.trim() ?? '',
    website: values.website?.trim() ?? '',
    cost: String(values.cost ?? '').trim(),
    deposit: String(values.deposit ?? '').trim(),
    status: values.status || 'researching',
    note: values.note?.trim() ?? '',
  }
}

export function createSong(values) {
  const allowedTypes = ['entrance', 'first-dance', 'parent-dance', 'cake-cutting', 'party', 'reception', 'other']
  return {
    id: id('song'),
    name: values.name?.trim() ?? '',
    link: values.link?.trim() ?? '',
    platform: values.platform ?? '',
    contentType: values.contentType ?? '',
    type: allowedTypes.includes(values.type) ? values.type : 'other',
  }
}

export function createSampleVendor() {
  return createVendor({
    name: 'Olive & Stone Events',
    category: 'Venue',
    contact: 'Sofia Andreou',
    email: 'sofia@oliveandstone.example',
    phone: '+357 99 654321',
    website: 'oliveandstone.example',
    cost: '4800',
    deposit: '1200',
    status: 'booked',
    note: 'Venue hire includes tables, chairs, lighting and day-of coordination.',
  })
}

export function dashboardSummary(data) {
  const guests = data?.guests ?? []
  return guests.reduce(
    (summary, guest) => {
      summary[guest.status] += guest.party
      summary.total += guest.party
      return summary
    },
    { total: 0, attending: 0, pending: 0, declined: 0 },
  )
}
