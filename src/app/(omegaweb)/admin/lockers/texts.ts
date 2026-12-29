import type { Texts } from '@/lib/languages'

export const texts = {
    manageLockers: { nb: 'Administrer skap', nn: 'Administrer skap', en: 'Manage lockers' },
    lockerLocations: { nb: 'Skaplokasjoner', nn: 'Skaplokasjonar', en: 'Locker locations' },
    create: { nb: 'Opprett', nn: 'Opprett', en: 'Create' },

    newLocker: { nb: 'Nytt skap', nn: 'Nytt skap', en: 'New locker' },
    locationNeededFirst: {
        nb: 'Opprett en skaplokasjon før du oppretter skap.',
        nn: 'Opprett ein skaplokasjon før du opprettar skap.',
        en: 'Create a locker location before you create lockers.',
    },

    newLocation: { nb: 'Ny lokasjon', nn: 'Ny lokasjon', en: 'New location' },
    newLockerLocation: { nb: 'Ny skaplokasjon', nn: 'Ny skaplokasjon', en: 'New locker location' },
    changeLocation: ({ building, floor }: { building: string, floor: number }) => ({
        nb: `Endre ${building} ${floor}. etasje`,
        nn: `Endre ${building} ${floor}. etasje`,
        en: `Change ${building} floor ${floor}`,
    }),
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    deleteLocation: { nb: 'Slett lokasjonen', nn: 'Slett lokasjonen', en: 'Delete the location' },
    hasLockers: (count: number) => ({
        nb: `Lokasjonen har ${count} skap, og kan ikke slettes før de er slettet.`,
        nn: `Lokasjonen har ${count} skap, og kan ikkje slettast før dei er sletta.`,
        en: `The location has ${count} ${count === 1 ? 'locker' : 'lockers'}, ` +
            `and cannot be deleted until ${count === 1 ? 'it is' : 'they are'} deleted.`,
    }),
} satisfies Texts
