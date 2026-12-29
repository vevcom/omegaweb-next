import type { Texts } from '@/lib/languages'

export const texts = {
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
    add: { nb: 'Legg til', nn: 'Legg til', en: 'Add' },
    user: { nb: 'Bruker', nn: 'Brukar', en: 'User' },

    profilePicture: { nb: 'Profilbilde', nn: 'Profilbilete', en: 'Profile picture' },
    chooseImage: { nb: 'Velg bilde', nn: 'Vel bilete', en: 'Choose image' },
    upload: { nb: 'Last opp', nn: 'Last opp', en: 'Upload' },
    bio: { nb: 'Bio', nn: 'Bio', en: 'Bio' },

    profileSettings: { nb: 'Profilinnstillinger', nn: 'Profilinnstillingar', en: 'Profile settings' },
    contactForOtherSettings: (email: string) => ({
        nb: `Har du andre brukerinnstillinger du ønsker å endre? Kontakt HS på ${email}`,
        nn: `Har du andre brukarinnstillingar du ønskjer å endre? Kontakt HS på ${email}`,
        en: `Are there other user settings you want to change? Contact the main board (HS) at ${email}`,
    }),
    mobile: { nb: 'Mobilnummer', nn: 'Mobilnummer', en: 'Mobile number' },
    allergies: { nb: 'Allergier / diett', nn: 'Allergiar / diett', en: 'Allergies / diet' },
    sex: { nb: 'Kjønn', nn: 'Kjønn', en: 'Gender' },
    relationshipStatus: { nb: 'Sivilstatus', nn: 'Sivilstatus', en: 'Relationship status' },
    imageConsent: {
        nb: 'Jeg samtykker til å bli tatt bilde av',
        nn: 'Eg samtykkjer til at det blir teke bilete av meg',
        en: 'I consent to being photographed',
    },

    email: { nb: 'E-post', nn: 'E-post', en: 'Email' },
    currentEmail: (email: string) => ({
        nb: `Nåværende e-post: ${email}`,
        nn: `Noverande e-post: ${email}`,
        en: `Current email: ${email}`,
    }),
    currentUnconfirmedEmail: (email: string) => ({
        nb: `Nåværende e-post: ${email} (ikke bekreftet)`,
        nn: `Noverande e-post: ${email} (ikkje stadfesta)`,
        en: `Current email: ${email} (not confirmed)`,
    }),
    newEmail: { nb: 'Ny e-post', nn: 'Ny e-post', en: 'New email' },
    currentPassword: { nb: 'Nåværende passord', nn: 'Noverande passord', en: 'Current password' },
    changeEmail: { nb: 'Endre e-post', nn: 'Endre e-post', en: 'Change email' },
    emailIs: (email: string) => ({
        nb: `E-posten er ${email}.`,
        nn: `E-posten er ${email}.`,
        en: `The email is ${email}.`,
    }),
    confirmationSentTo: (email: string) => ({
        nb: `Vi har sendt en bekreftelseslenke til ${email}. E-posten endres når lenken er fulgt.`,
        nn: `Vi har sendt ei stadfestingslenkje til ${email}. E-posten blir endra når lenkja er følgd.`,
        en: `We have sent a confirmation link to ${email}. The email is changed once the link has been followed.`,
    }),

    userSettingsForAdmin: {
        nb: 'Brukerinnstillinger (admin)',
        nn: 'Brukarinnstillingar (admin)',
        en: 'User settings (admin)',
    },
    firstname: { nb: 'Fornavn', nn: 'Førenamn', en: 'First name' },
    lastname: { nb: 'Etternavn', nn: 'Etternamn', en: 'Last name' },
    username: { nb: 'Brukernavn', nn: 'Brukarnamn', en: 'Username' },

    class: { nb: 'Klasse', nn: 'Klasse', en: 'Year' },

    studyProgrammes: { nb: 'Studieprogram', nn: 'Studieprogram', en: 'Study programmes' },
    noStudyProgramme: {
        nb: 'Brukeren står ikke på noe studieprogram.',
        nn: 'Brukaren står ikkje på noko studieprogram.',
        en: 'The user is not registered on any study programme.',
    },
    addStudyProgramme: { nb: 'Legg til studieprogram', nn: 'Legg til studieprogram', en: 'Add study programme' },

    archiveUser: { nb: 'Arkiver bruker', nn: 'Arkiver brukar', en: 'Archive user' },
    archiveMyAccount: { nb: 'Arkiver kontoen min', nn: 'Arkiver kontoen min', en: 'Archive my account' },
    archiveTheUser: { nb: 'Arkiver brukeren', nn: 'Arkiver brukaren', en: 'Archive the user' },
    whatArchivingMeans: {
        nb: 'En arkivert bruker kan ikke logge inn, får ingen e-post eller varsler, og vises ikke i brukerlister. '
            + 'Dataene beholdes, og en administrator kan åpne kontoen igjen.',
        nn: 'Ein arkivert brukar kan ikkje logge inn, får ingen e-post eller varsel, og blir ikkje vist i brukarlister. '
            + 'Dataa blir tekne vare på, og ein administrator kan opne kontoen igjen.',
        en: 'An archived user cannot sign in, gets no email or notifications, and is not shown in lists of users. '
            + 'The data is kept, and an administrator can reopen the account.',
    },
} satisfies Texts
