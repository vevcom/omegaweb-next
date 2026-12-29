import { defineErrors } from './defineErrors'
import { texts as authorizerTexts } from '@/auth/authorizer/texts'
import type { ErrorKind } from './error'

/** An error of each kind, by the kind, for a failure that no service has declared an error of its own for. */
export const commonErrors = defineErrors('common', {
    DUPLICATE: {
        kind: 'DUPLICATE',
        text: {
            nb: 'En ressurs med samme navn eksisterer allerede',
            nn: 'Ein ressurs med same namn eksisterer allereie',
            en: 'A resource with the same name already exists',
        },
    },
    'NOT FOUND': {
        kind: 'NOT FOUND',
        text: { nb: 'Fant ikke ressursen', nn: 'Fann ikkje ressursen', en: 'The resource was not found' },
    },
    'BAD PARAMETERS': {
        kind: 'BAD PARAMETERS',
        text: { nb: 'Feil i parametrene', nn: 'Feil i parametrane', en: 'Something is wrong with the parameters' },
    },
    'BAD DATA': {
        kind: 'BAD DATA',
        text: { nb: 'Feil i dataene', nn: 'Feil i dataa', en: 'Something is wrong with the data' },
    },
    'UNKNOWN ERROR': {
        kind: 'UNKNOWN ERROR',
        text: {
            nb: 'En ukjent feil har oppstått',
            nn: 'Det har oppstått ein ukjend feil',
            en: 'An unknown error has occurred',
        },
    },
    'JWT EXPIRED': {
        kind: 'JWT EXPIRED',
        text: { nb: 'Din innlogging har utløpt', nn: 'Innlogginga di har gått ut', en: 'Your login has expired' },
    },
    'JWT INVALID': {
        kind: 'JWT INVALID',
        text: { nb: 'Din innlogging er ugyldig', nn: 'Innlogginga di er ugyldig', en: 'Your login is invalid' },
    },
    'SERVER ERROR': {
        kind: 'SERVER ERROR',
        text: { nb: 'En serverfeil har oppstått', nn: 'Det har oppstått ein serverfeil', en: 'A server error has occurred' },
    },
    'INVALID CONFIGURATION': {
        kind: 'INVALID CONFIGURATION',
        text: { nb: 'Konfigurasjonen er ugyldig', nn: 'Konfigurasjonen er ugyldig', en: 'The configuration is invalid' },
    },
    'NOT IMPLEMENTED': {
        kind: 'NOT IMPLEMENTED',
        text: {
            nb: 'Funksjonen er ikke implementert',
            nn: 'Funksjonen er ikkje implementert',
            en: 'The feature is not implemented',
        },
    },
    'INVALID API KEY': {
        kind: 'INVALID API KEY',
        text: { nb: 'API-nøkkelen er ugyldig', nn: 'API-nøkkelen er ugyldig', en: 'The API key is invalid' },
    },
    UNAUTHORIZED: {
        kind: 'UNAUTHORIZED',
        text: authorizerTexts.noAccess,
    },
    UNAUTHENTICATED: {
        kind: 'UNAUTHENTICATED',
        text: { nb: 'Du er ikke innlogget', nn: 'Du er ikkje innlogga', en: 'You are not signed in' },
    },
    'UNPERMITTED CASCADE': {
        kind: 'UNPERMITTED CASCADE',
        text: {
            nb: 'Du kan ikke slette denne ressursen fordi den er tilknyttet andre ressurser',
            nn: 'Du kan ikkje slette denne ressursen fordi han er knytt til andre ressursar',
            en: 'You cannot delete this resource because other resources are connected to it',
        },
    },
    DISSALLOWED: {
        kind: 'DISSALLOWED',
        text: {
            nb: 'Du har ikke lov til å gjøre dette',
            nn: 'Du har ikkje lov til å gjere dette',
            en: 'You are not allowed to do this',
        },
    },
    'INSUFFICIENT FUNDS': {
        kind: 'INSUFFICIENT FUNDS',
        text: {
            nb: 'Kontoen har ikke nok midler',
            nn: 'Kontoen har ikkje nok midlar',
            en: 'The account does not have sufficient funds',
        },
    },
    'ACCOUNT FROZEN': {
        kind: 'ACCOUNT FROZEN',
        text: { nb: 'Kontoen er frosset', nn: 'Kontoen er frosen', en: 'The account is frozen' },
    },
} satisfies { [Kind in ErrorKind]: { kind: Kind, text: object } })
