import type { Texts } from '@/lib/languages'

export const texts = {
    myPage: { nb: 'Min side', nn: 'Mi side', en: 'My page' },
    myRegistrations: { nb: 'Mine påmeldinger', nn: 'Påmeldingane mine', en: 'My registrations' },
    waitingList: { nb: 'Venteliste', nn: 'Venteliste', en: 'Waiting list' },

    studies: { nb: 'Studie', nn: 'Studium', en: 'Studies' },
    class: { nb: 'Klasse', nn: 'Klasse', en: 'Year' },
    noClass: { nb: 'Ingen klasse registrert', nn: 'Ingen klasse registrert', en: 'No year registered' },
    studyProgramme: { nb: 'Studieprogram', nn: 'Studieprogram', en: 'Study programme' },
    noStudyProgramme: {
        nb: 'Ingen studieprogram registrert',
        nn: 'Ingen studieprogram registrerte',
        en: 'No study programme registered',
    },

    contactInfo: { nb: 'Kontaktinfo og mat', nn: 'Kontaktinfo og mat', en: 'Contact details and food' },
    mobile: { nb: 'Mobilnummer', nn: 'Mobilnummer', en: 'Mobile number' },
    allergies: {
        nb: 'Allergier og matpreferanser',
        nn: 'Allergiar og matpreferansar',
        en: 'Allergies and food preferences',
    },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },

    notificationsFromContactor: {
        nb: 'Varslinger fra Contactor',
        nn: 'Varslingar frå Contactor',
        en: 'Notifications from Contactor',
    },

    dots: { nb: 'Prikker', nn: 'Prikkar', en: 'Dots' },
    noDots: { nb: 'Du har ingen aktive prikker.', nn: 'Du har ingen aktive prikkar.', en: 'You have no active dots.' },
    dotsLeft: ({ left, given, lastExpires }: { left: number, given: number, lastExpires: string }) => ({
        nb: `${left} av ${given} igjen · siste utløper ${lastExpires}`,
        nn: `${left} av ${given} igjen · den siste går ut ${lastExpires}`,
        en: `${left} of ${given} left · the last expires ${lastExpires}`,
    }),

    logOut: { nb: 'Logg ut', nn: 'Logg ut', en: 'Sign out' },
} satisfies Texts
