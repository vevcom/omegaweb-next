import type { ApiKey } from '@/prisma-generated-pn-types'

export const apiKeyFieldsToExpose = [
    'id',
    'active',
    'createdAt',
    'updatedAt',
    'name',
    'permissions',
    'expiresAt'
] as const satisfies (keyof ApiKey)[]

export const apiKeyLength = 32 as const
