import type { User } from '@/prisma-generated-pn-types'

const dotBaseDurationDays = 30

export const dotBaseDuration = 1000 * 60 * 60 * 24 * dotBaseDurationDays

/** What is shown of the one who has a dot and of the one who gave it. */
export const dotUserFields = ['firstname', 'lastname', 'username'] as const satisfies (keyof User)[]
