import type { Texts } from '@/lib/languages'

export const texts = {
    lockerWithNumber: (lockerId: number) => ({
        nb: `Skap ${lockerId}`,
        nn: `Skap ${lockerId}`,
        en: `Locker ${lockerId}`,
    }),
    allLockers: { nb: 'Alle skap', nn: 'Alle skap', en: 'All lockers' },

    doesNotExist: { nb: 'Dette skapet finnes ikke', nn: 'Dette skapet finst ikkje', en: 'This locker does not exist' },
    contactIfWrong: {
        nb: 'Om du mener dette er en feil, ta kontakt med VevCom.',
        nn: 'Om du meiner dette er ein feil, ta kontakt med VevCom.',
        en: 'If you think this is a mistake, contact VevCom.',
    },

    onBehalfOf: { nb: 'På vegne av', nn: 'På vegner av', en: 'On behalf of' },
    indefinitely: { nb: 'Ubestemt tid', nn: 'Ubestemt tid', en: 'No end date' },
    isFree: { nb: 'Skapet er ledig', nn: 'Skapet er ledig', en: 'The locker is free' },
    release: { nb: 'Frigi skapet', nn: 'Frigi skapet', en: 'Release the locker' },

    reserveLocker: { nb: 'Reserver skapet', nn: 'Reserver skapet', en: 'Reserve the locker' },
    reserve: { nb: 'Reserver', nn: 'Reserver', en: 'Reserve' },
    changeReservation: { nb: 'Endre reservasjonen', nn: 'Endre reservasjonen', en: 'Change the reservation' },
    update: { nb: 'Oppdater', nn: 'Oppdater', en: 'Update' },
    reserveFor: { nb: 'Reserver for', nn: 'Reserver for', en: 'Reserve for' },
    myself: { nb: 'Meg selv', nn: 'Meg sjølv', en: 'Myself' },
    reserveIndefinitely: {
        nb: 'Reserver på ubestemt tid',
        nn: 'Reserver på ubestemt tid',
        en: 'Reserve indefinitely',
    },
    reserveUntil: { nb: 'Reserver fram til', nn: 'Reserver fram til', en: 'Reserve until' },

    moveLocker: { nb: 'Flytt skapet', nn: 'Flytt skapet', en: 'Move the locker' },
    move: { nb: 'Flytt', nn: 'Flytt', en: 'Move' },
    deleteLocker: { nb: 'Slett skapet', nn: 'Slett skapet', en: 'Delete the locker' },
    releaseBeforeDeleting: {
        nb: 'Skapet er reservert. Frigi det før det slettes.',
        nn: 'Skapet er reservert. Frigi det før det blir sletta.',
        en: 'The locker is reserved. Release it before deleting it.',
    },
} satisfies Texts
