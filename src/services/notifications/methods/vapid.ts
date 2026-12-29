import '@ow-server-only'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'

/**
 * The server's key pair for signing pushes, known as VAPID keys. Browsers subscribe with the public
 * key, so replacing the pair cuts off every saved push subscription.
 */
export const vapid = {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
}

/** Who push services may contact about the pushes: Omega's web committee. */
export const vapidSubject = () => `mailto:vevcom@${DomainContext.mailDomainOf(Site.root)}`

export const pushIsConfigured = Boolean(vapid.publicKey && vapid.privateKey)
