import type { Texts } from '@/lib/languages'

export const texts = {
    registerFor: (admission: string) => ({
        nb: `Registrer opptak for ${admission}`,
        nn: `Registrer opptak for ${admission}`,
        en: `Register admission for ${admission}`,
    }),
    registerByCode: { nb: 'Registrer med QR-kode', nn: 'Registrer med QR-kode', en: 'Register with a QR code' },
    registered: (name: string) => ({
        nb: `${name} er registrert`,
        nn: `${name} er registrert`,
        en: `${name} is registered`,
    }),
    findSoelle: { nb: 'Søk opp soellen', nn: 'Søk opp soellen', en: 'Search for the soelle' },
    onlySoelle: {
        nb: 'Kun en soelle kan ta opptaksprøver. Filtrer på medlemskap for å finne dem.',
        nn: 'Berre ein soelle kan ta opptaksprøver. Filtrer på medlemskap for å finne dei.',
        en: 'Only a soelle (a new member) can take admission trials. Filter by membership to find them.',
    },
    register: { nb: 'Registrer', nn: 'Registrer', en: 'Register' },
    mayNotSearchUsers: {
        nb: 'Du mangler tilgangen «Les bruker», og kan derfor ikke søke opp soellen. Registrer med Omega-ID i stedet.',
        nn: 'Du manglar tilgangen «Les bruker», og kan derfor ikkje søkje opp soellen. Registrer med Omega-ID i staden.',
        en: 'You do not have the permission "Les bruker", so you cannot search for the soelle. '
            + 'Register with Omega-ID instead.',
    },
} satisfies Texts
