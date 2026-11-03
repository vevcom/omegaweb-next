import { z } from 'zod'

const dataFieldSchemas = z.object({
    // Browsers submit textarea line breaks as CRLF.
    text: z.string().transform(text => text.replace(/\r\n/g, '\n')).pipe(
        z.string().trim().min(1, 'Svaret kan ikke være tomt').max(20_000, 'Maksimum 20 000 tegn')
    ),
})

const paramsFieldSchemas = z.object({
    address: z.string(),
    // Capped at Postgres INTEGER, so an oversized id is a bad request rather than a database error.
    mailId: z.number().int().positive().max(2_147_483_647),
    search: z.string().trim().max(100).optional(),
})

const alias = paramsFieldSchemas.pick({
    address: true,
})

const mail = paramsFieldSchemas.pick({
    address: true,
    mailId: true,
})

export const mailInboxSchemas = {
    data: {
        reply: dataFieldSchemas.pick({
            text: true,
        }),
    },
    params: {
        readAlias: alias,
        readMails: paramsFieldSchemas.pick({
            address: true,
            search: true,
        }),
        readMail: mail,
        reply: mail,
    },
}
