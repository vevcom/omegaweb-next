import { AppPlatform } from '@/prisma-generated-pn-types'
import { siteNameSchema } from '@/lib/sites/site'
import { z } from 'zod'

// Both Apple's hex and Google's tokens fit it, and it goes into the address of a request to Apple.
const tokenSchema = z.string().regex(/^[\w:-]{1,4096}$/, 'Dette er ikke en adresse for push-varsler')

export const appPushDeviceDataFieldSchemas = z.object({
    site: siteNameSchema,
    platform: z.nativeEnum(AppPlatform),
    token: tokenSchema,
})

export const appPushDeviceParamsFieldSchemas = z.object({
    userId: z.number(),
    token: tokenSchema,
})
