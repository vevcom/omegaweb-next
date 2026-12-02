import { mailAddressDataFieldSchemas } from '@/services/mail/address/schemas'
import { mailOwnerRequirements, mailParamsFieldSchemas } from '@/services/mail/schemas'
import { z } from 'zod'

/** The address is written as the address sub-service has it, and is its to store, see mail/address. */
export const mailAliasDataFieldSchemas = z.object({
    localPart: mailAddressDataFieldSchemas.shape.localPart,
    domain: mailAddressDataFieldSchemas.shape.domain,
    description: z.string(),
    ownerRequirements: mailOwnerRequirements,
})

export const mailAliasParamsFieldSchemas = z.object({
    id: z.coerce.number().min(1),
    markOwnedByUserId: mailParamsFieldSchemas.shape.markOwnedByUserId,
    /** The user whose aliases are read. */
    userId: z.coerce.number().min(1),
})
