import { createCartItem, createDraft } from './draft.js'

export const demoMessage = {
  ready: 'ourmoments:demo-ready',
  rsvp: 'ourmoments:demo-rsvp',
  website: 'ourmoments:demo-website',
}

export function createShowcaseSite() {
  const draft = createDraft('wedding', 'monument')
  draft.title = 'Alex & Jamie'
  draft.date = '2027-09-18'
  draft.rsvpBody = 'Try an RSVP with a made-up name, then check the host dashboard.'
  return createCartItem(draft)
}
