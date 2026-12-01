import { z } from 'zod'

const dataFieldSchemas = z.object({
    email: z.string().trim().toLowerCase().email('Ugyldig e-postadresse')
        .max(200, 'Maks lengde er 200 tegn'),
    currentPassword: z.string().max(50).optional(),
})

const paramsFieldSchemas = z.object({
    id: z.number(),
    // The company user changing it, when it is one, who gives their password to change their own.
    changedByCompanyUserId: z.number().optional(),
})

const id = paramsFieldSchemas.pick({ id: true })

export const companyUserAuthSchemas = {
    data: {
        registerNewEmail: dataFieldSchemas.pick({ email: true, currentPassword: true }),
    },
    params: {
        sendPasswordLink: id,
        registerNewEmail: paramsFieldSchemas.pick({ id: true, changedByCompanyUserId: true }),
    },
}
