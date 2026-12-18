import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'

/**
 * Who owns an alias or a mailing list when it is created. No owners becomes one requirement with
 * no conditions, which no one passes, so it is the mail server admins' alone, where a visibility
 * with no requirements would be everyone's. Once created, the owners change through the
 * visibility operations, which refuse to empty them.
 */
export const mailOwnerRequirements = visibilityRequirementsSchema
    .default([])
    .transform(requirements => (requirements.length ? requirements : [{ conditions: [] }]))

/**
 * Params of mail's root, and the reader whose aliases, lists and groups a read marks as theirs,
 * which the other mail services' schemas pick from here.
 */
export const mailParamsFieldSchemas = z.object({
    markOwnedByUserId: z.coerce.number().min(1).optional(),
    mailingListId: z.number().min(1),
})

export const mailDataFieldSchemas = z.object({
    mailAliasId: z.number().min(1),
    mailingListId: z.number().min(1),
    mailAddressExternalId: z.number().min(1),
    userId: z.number().min(1),
    groupId: z.number().min(1),
    userIds: z.array(z.number().min(1)),
})
