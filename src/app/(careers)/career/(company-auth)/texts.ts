import type { Texts } from '@/lib/languages'

export const texts = {
    companyLogin: { nb: 'Bedriftsinnlogging', nn: 'Bedriftsinnlogging', en: 'Company login' },
    logOutToLogInAsCompanyUser: {
        nb: 'Logg ut for å logge inn som en bedriftsbruker.',
        nn: 'Logg ut for å logge inn som ein bedriftsbrukar.',
        en: 'Sign out to sign in as a company user.',
    },
    wrongCredentials: {
        nb: 'Feil e-post eller passord.',
        nn: 'Feil e-post eller passord.',
        en: 'Wrong email or password.',
    },
    howNewUsersStart: {
        nb: 'En ny bedriftsbruker får en e-post fra Contactor eller fra en administrator i bedriften med en ' +
            'lenke for å velge passord.',
        nn: 'Ein ny bedriftsbrukar får ein e-post frå Contactor eller frå ein administrator i bedrifta med ei ' +
            'lenkje for å velje passord.',
        en: 'A new company user gets an email from Contactor or from an administrator in the company with a ' +
            'link for choosing a password.',
    },

    choosePassword: { nb: 'Velg passord', nn: 'Vel passord', en: 'Choose a password' },
    savePasswordAndLogIn: {
        nb: 'Lagre passord og logg inn',
        nn: 'Lagre passord og logg inn',
        en: 'Save password and sign in',
    },
    passwordLinkInvalid: {
        nb: 'Lenken er ugyldig, utløpt eller allerede brukt. Be en administrator for bedriften om å sende deg en ny.',
        nn: 'Lenkja er ugyldig, har gått ut eller er allereie brukt. ' +
            'Be ein administrator for bedrifta om å sende deg ei ny.',
        en: 'The link is invalid, has expired or is already used. ' +
            'Ask an administrator of the company to send you a new one.',
    },

    emailLinkIncomplete: {
        nb: 'Lenken er ufullstendig. Be om en ny fra siden til brukeren.',
        nn: 'Lenkja er ufullstendig. Be om ei ny frå sida til brukaren.',
        en: 'The link is incomplete. Ask for a new one from the page of the user.',
    },
    emailConfirmed: {
        nb: 'E-postadressen er bekreftet',
        nn: 'E-postadressa er stadfesta',
        en: 'The email address is confirmed',
    },
    youNowLogInWith: (email: string) => ({
        nb: `Du logger inn med ${email} fra nå av.`,
        nn: `Du loggar inn med ${email} frå no av.`,
        en: `From now on you sign in with ${email}.`,
    }),
} satisfies Texts
