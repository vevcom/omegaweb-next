import type { Texts } from '@/lib/languages'

export const texts = {
    floorIsInteger: {
        nb: 'Etasje må være et heltall',
        nn: 'Etasje må vere eit heiltal',
        en: 'Floor must be a whole number',
    },
    hasLockers: ({ building, floor, lockers }: { building: string, floor: number, lockers: number }) => ({
        nb: `${building} ${floor}. etasje har ${lockers} skap. Slett skapene før lokasjonen.`,
        nn: `${building} ${floor}. etasje har ${lockers} skap. Slett skapa før lokasjonen.`,
        en: `${building} floor ${floor} has ${lockers} ${lockers === 1 ? 'locker' : 'lockers'}. ` +
            `Delete ${lockers === 1 ? 'the locker' : 'the lockers'} before the location.`,
    }),
} satisfies Texts
