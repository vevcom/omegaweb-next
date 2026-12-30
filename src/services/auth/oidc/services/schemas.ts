import {
    OIDC_CALLBACK_ADDRESSES_MAX,
    OIDC_CALLBACK_ADDRESS_MAX_LENGTH,
    OIDC_CLIENT_ID,
    scopesAvailableForDynamicServices,
} from './constants'
import { OmegaJWTAudienceFields } from '@/lib/jwt/constants'
import { oidcLib } from '@/services/auth/oidc/lib'
import { z } from 'zod'

export const oidcServiceDataFieldSchemas = z.object({
    name: z.string().trim().min(2).max(100),
    clientId: z.string().trim().regex(
        OIDC_CLIENT_ID,
        'Bruk bare bokstavene a til z, tall, punktum, bindestrek og understrek, og høyst 100 tegn',
    ).refine(
        // A token of the service names it as its audience, and must not pass for another kind of ours.
        clientId => !OmegaJWTAudienceFields.some(audience => audience === clientId.toLowerCase()),
        'Denne klient-ID-en er opptatt',
    ),
    redirectUris: z.string().trim().array()
        .transform(uris => Array.from(new Set(uris.filter(uri => uri !== ''))))
        .superRefine((uris, context) => {
            const refuse = (message: string) => context.addIssue({ code: z.ZodIssueCode.custom, message })
            if (uris.length === 0) refuse('Skriv minst én adresse')
            if (uris.length > OIDC_CALLBACK_ADDRESSES_MAX) refuse(`Skriv høyst ${OIDC_CALLBACK_ADDRESSES_MAX} adresser`)
            uris.filter(uri => uri.length > OIDC_CALLBACK_ADDRESS_MAX_LENGTH || !oidcLib.isCallbackAddress(uri))
                .forEach(uri => refuse(
                    `«${uri}» kan ikke brukes. Skriv hele adressen, med https:// først og uten #. `
                    + 'Bare localhost kan ha http://',
                ))
        }),
    scopes: z.enum(scopesAvailableForDynamicServices).array()
        .refine(scopes => scopes.includes('openid'), 'Tjenesten må få openid for å logge inn noen'),
    /** Whether the service is given a secret, for one that can keep it. */
    withSecret: z.boolean(),
    basedOnRoleIds: z.number().array(),
    roleIds: z.number().array().transform(ids => Array.from(new Set(ids))),
})

export const oidcServiceParamsFieldSchemas = z.object({
    id: z.number(),
    clientId: z.string(),
})
