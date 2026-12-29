import type { Texts } from '@/lib/languages'

export const texts = {
    notInGroup: {
        nb: 'Du må høre til gruppen du reserverer for.',
        nn: 'Du må høyre til gruppa du reserverer for.',
        en: 'You must belong to the group you reserve for.',
    },
    alreadyReserved: {
        nb: 'Skapet er allerede reservert.',
        nn: 'Skapet er allereie reservert.',
        en: 'The locker is already reserved.',
    },
    reservationEnded: {
        nb: 'Reservasjonen er avsluttet, og kan ikke endres.',
        nn: 'Reservasjonen er avslutta, og kan ikkje endrast.',
        en: 'The reservation has ended and cannot be changed.',
    },
} satisfies Texts
