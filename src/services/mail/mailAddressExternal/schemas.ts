import { isOwnMailAddress } from '@/services/mail/domains'
import { z } from 'zod'

export const mailAddressExternalDataFieldSchemas = z.object({
    address: z.string().email().min(2).max(50)
        .refine(
            address => !isOwnMailAddress(address),
            'E-postadressen inneholder et forbudt domenenavn.',
        ),
    description: z.string().max(200).optional(),
})

export const mailAddressExternalParamsFieldSchemas = z.object({
    id: z.coerce.number().min(1),
})
