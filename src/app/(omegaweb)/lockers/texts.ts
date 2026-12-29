import type { Texts } from '@/lib/languages'

export const texts = {
    lockers: { nb: 'Skap', nn: 'Skap', en: 'Lockers' },
    locker: { nb: 'Skap', nn: 'Skap', en: 'Locker' },
    lockerNumber: { nb: 'Skapnummer', nn: 'Skapnummer', en: 'Locker number' },
    goToLocker: { nb: 'Gå til skap', nn: 'Gå til skap', en: 'Go to locker' },

    building: { nb: 'Bygning', nn: 'Bygning', en: 'Building' },
    floor: { nb: 'Etasje', nn: 'Etasje', en: 'Floor' },
    onFloor: (floor: number) => ({
        nb: `${floor}. etasje`,
        nn: `${floor}. etasje`,
        en: `floor ${floor}`,
    }),
    floorNumber: (floor: number) => ({ nb: `${floor}.`, nn: `${floor}.`, en: `${floor}` }),

    location: { nb: 'Sted', nn: 'Stad', en: 'Location' },
    reservedBy: { nb: 'Reservert av', nn: 'Reservert av', en: 'Reserved by' },
    reservedFor: { nb: 'For', nn: 'For', en: 'For' },
    until: { nb: 'Til', nn: 'Til', en: 'Until' },
    free: { nb: 'Ledig', nn: 'Ledig', en: 'Free' },
    indefinite: { nb: 'Ubestemt', nn: 'Ubestemt', en: 'No end date' },

    scanTheCode: {
        nb: 'Skann QR-koden på skapet',
        nn: 'Skann QR-koden på skapet',
        en: 'Scan the QR code on the locker',
    },
    codeIsOfNoLocker: {
        nb: 'QR-koden er ikke til et skap',
        nn: 'QR-koden er ikkje til eit skap',
        en: 'The QR code does not belong to a locker',
    },
    lockerFound: { nb: 'Skap funnet', nn: 'Fann skapet', en: 'Locker found' },
} satisfies Texts
