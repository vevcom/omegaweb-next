import { defineErrors } from './defineErrors'

/**
 * What the database may refuse. The text ends up as a general error in the form that was submitted, so it says what the
 * user can do about it rather than what the database objected to.
 */
export const databaseErrors = defineErrors('database', {
    valueTooLong: {
        kind: 'BAD DATA',
        text: {
            nb: 'En av verdiene er for lang.',
            nn: 'Ein av verdiane er for lang.',
            en: 'One of the values is too long.',
        },
    },
    alreadyExists: {
        kind: 'DUPLICATE',
        text: { nb: 'Dette finnes allerede.', nn: 'Dette finst allereie.', en: 'This already exists.' },
    },
    brokenReference: {
        kind: 'BAD PARAMETERS',
        text: {
            nb: 'Det du viser til finnes ikke, eller noe annet avhenger av det.',
            nn: 'Det du viser til finst ikkje, eller noko anna er avhengig av det.',
            en: 'What you refer to does not exist, or something else depends on it.',
        },
    },
    requiredFieldMissing: {
        kind: 'BAD DATA',
        text: { nb: 'Et påkrevd felt mangler.', nn: 'Eit påkravd felt manglar.', en: 'A required field is missing.' },
    },
    valueOutOfRange: {
        kind: 'BAD DATA',
        text: {
            nb: 'En av verdiene er utenfor gyldig område.',
            nn: 'Ein av verdiane er utanfor gyldig område.',
            en: 'One of the values is out of range.',
        },
    },
    notFound: {
        kind: 'NOT FOUND',
        text: { nb: 'Fant ikke ressursen', nn: 'Fann ikkje ressursen', en: 'The resource was not found' },
    },
    nothingToConnect: {
        kind: 'NOT FOUND',
        text: {
            nb: 'Fant ikke det som skulle kobles til.',
            nn: 'Fann ikkje det som skulle koplast til.',
            en: 'What was to be connected was not found.',
        },
    },
    databaseSlow: {
        kind: 'SERVER ERROR',
        text: {
            nb: 'Databasen svarte ikke i tide. Prøv igjen.',
            nn: 'Databasen svarte ikkje i tide. Prøv igjen.',
            en: 'The database did not answer in time. Try again.',
        },
    },
    operationSlow: {
        kind: 'SERVER ERROR',
        text: {
            nb: 'Operasjonen tok for lang tid. Prøv igjen.',
            nn: 'Operasjonen tok for lang tid. Prøv igjen.',
            en: 'The operation took too long. Try again.',
        },
    },
    changedBySomeoneElse: {
        kind: 'SERVER ERROR',
        text: {
            nb: 'Noen andre endret det samme samtidig. Prøv igjen.',
            nn: 'Nokon andre endra det same samtidig. Prøv igjen.',
            en: 'Someone else changed the same thing at the same time. Try again.',
        },
    },
    unknown: {
        kind: 'UNKNOWN ERROR',
        text: {
            nb: 'En ukjent databasefeil oppstod.',
            nn: 'Det oppstod ein ukjend databasefeil.',
            en: 'An unknown database error occurred.',
        },
    },
})
