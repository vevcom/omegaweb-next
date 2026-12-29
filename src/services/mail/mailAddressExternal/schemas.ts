import { mailLib } from '@/services/mail/lib'
import { z } from 'zod'

export const mailAddressExternalDataFieldSchemas = z.object({
    address: z.string().email().min(2).max(50)
        .refine(
            address => !mailLib.isOwnMailAddress(address),
            'E-postadressen inneholder et forbudt domenenavn.',
        ),
    description: z.string().max(200).optional(),
})

export const mailAddressExternalParamsFieldSchemas = z.object({
    id: z.number().min(1),
})
