import { Clerk } from '@clerk/clerk-js'

let clerkPromise

export function clerkEnabled() {
  return Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)
}

export async function getClerk() {
  if (!clerkEnabled()) return null

  clerkPromise ??= (async () => {
    const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
    const clerk = new Clerk(publishableKey)
    await clerk.load()
    return clerk
  })()

  return clerkPromise
}

export function clerkProfile(user) {
  if (!user) return null

  return {
    id: user.id,
    firstName: user.firstName || user.username || 'Host',
    lastName: user.lastName || '',
    email: user.primaryEmailAddress?.emailAddress || '',
    imageUrl: user.imageUrl || '',
  }
}
