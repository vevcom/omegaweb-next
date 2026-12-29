import type { Texts } from '@/lib/languages'

/** What is said of a failure whose message is not the service's own: of its code, or of what the database refused. */
export const texts = {
    duplicate: {
        nb: 'En ressurs med samme navn eksisterer allerede',
        nn: 'Ein ressurs med same namn eksisterer allereie',
        en: 'A resource with the same name already exists',
    },
    notFound: { nb: 'Fant ikke ressursen', nn: 'Fann ikkje ressursen', en: 'The resource was not found' },
    badParameters: { nb: 'Feil i parametrene', nn: 'Feil i parametrane', en: 'Something is wrong with the parameters' },
    badData: { nb: 'Feil i dataene', nn: 'Feil i dataa', en: 'Something is wrong with the data' },
    unknownError: {
        nb: 'En ukjent feil har oppstått',
        nn: 'Det har oppstått ein ukjend feil',
        en: 'An unknown error has occurred',
    },
    loginExpired: { nb: 'Din innlogging har utløpt', nn: 'Innlogginga di har gått ut', en: 'Your login has expired' },
    loginInvalid: { nb: 'Din innlogging er ugyldig', nn: 'Innlogginga di er ugyldig', en: 'Your login is invalid' },
    serverError: {
        nb: 'En serverfeil har oppstått',
        nn: 'Det har oppstått ein serverfeil',
        en: 'A server error has occurred',
    },
    invalidConfiguration: {
        nb: 'Konfigurasjonen er ugyldig',
        nn: 'Konfigurasjonen er ugyldig',
        en: 'The configuration is invalid',
    },
    notImplemented: {
        nb: 'Funksjonen er ikke implementert',
        nn: 'Funksjonen er ikkje implementert',
        en: 'The feature is not implemented',
    },
    invalidApiKey: { nb: 'API-nøkkelen er ugyldig', nn: 'API-nøkkelen er ugyldig', en: 'The API key is invalid' },
    notSignedIn: { nb: 'Du er ikke innlogget', nn: 'Du er ikkje innlogga', en: 'You are not signed in' },
    unpermittedCascade: {
        nb: 'Du kan ikke slette denne ressursen fordi den er tilknyttet andre ressurser',
        nn: 'Du kan ikkje slette denne ressursen fordi han er knytt til andre ressursar',
        en: 'You cannot delete this resource because other resources are connected to it',
    },
    disallowed: {
        nb: 'Du har ikke lov til å gjøre dette',
        nn: 'Du har ikkje lov til å gjere dette',
        en: 'You are not allowed to do this',
    },
    insufficientFunds: {
        nb: 'Kontoen har ikke nok midler',
        nn: 'Kontoen har ikkje nok midlar',
        en: 'The account does not have sufficient funds',
    },
    accountFrozen: { nb: 'Kontoen er frosset', nn: 'Kontoen er frosen', en: 'The account is frozen' },

    valueTooLong: {
        nb: 'En av verdiene er for lang.',
        nn: 'Ein av verdiane er for lang.',
        en: 'One of the values is too long.',
    },
    alreadyExists: { nb: 'Dette finnes allerede.', nn: 'Dette finst allereie.', en: 'This already exists.' },
    brokenReference: {
        nb: 'Det du viser til finnes ikke, eller noe annet avhenger av det.',
        nn: 'Det du viser til finst ikkje, eller noko anna er avhengig av det.',
        en: 'What you refer to does not exist, or something else depends on it.',
    },
    requiredFieldMissing: {
        nb: 'Et påkrevd felt mangler.',
        nn: 'Eit påkravd felt manglar.',
        en: 'A required field is missing.',
    },
    valueOutOfRange: {
        nb: 'En av verdiene er utenfor gyldig område.',
        nn: 'Ein av verdiane er utanfor gyldig område.',
        en: 'One of the values is out of range.',
    },
    nothingToConnect: {
        nb: 'Fant ikke det som skulle kobles til.',
        nn: 'Fann ikkje det som skulle koplast til.',
        en: 'What was to be connected was not found.',
    },
    databaseSlow: {
        nb: 'Databasen svarte ikke i tide. Prøv igjen.',
        nn: 'Databasen svarte ikkje i tide. Prøv igjen.',
        en: 'The database did not answer in time. Try again.',
    },
    operationSlow: {
        nb: 'Operasjonen tok for lang tid. Prøv igjen.',
        nn: 'Operasjonen tok for lang tid. Prøv igjen.',
        en: 'The operation took too long. Try again.',
    },
    changedBySomeoneElse: {
        nb: 'Noen andre endret det samme samtidig. Prøv igjen.',
        nn: 'Nokon andre endra det same samtidig. Prøv igjen.',
        en: 'Someone else changed the same thing at the same time. Try again.',
    },
    unknownDatabaseError: {
        nb: 'En ukjent databasefeil oppstod.',
        nn: 'Det oppstod ein ukjend databasefeil.',
        en: 'An unknown database error occurred.',
    },
} satisfies Texts
