import { revocationCheckMaxAge, sessionMaxAge } from '@/auth/nextAuth/constants'

/** How often the end of a login session that is used is moved forward at most, in milliseconds. */
export const loginSessionExtendedEvery = 24 * 60 * 60 * 1000

/**
 * How long a login session stands from when it was last extended, in milliseconds. It is not extended at every use,
 * nor by a token that is trusted without it, so it is given that much more than a token has: no token runs out later
 * than its login session.
 */
export const loginSessionLifetime = sessionMaxAge + loginSessionExtendedEvery + revocationCheckMaxAge
