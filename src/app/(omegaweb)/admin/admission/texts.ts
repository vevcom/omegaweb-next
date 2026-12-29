import type { Texts } from '@/lib/languages'

export const texts = {
    admission: { nb: 'Opptak', nn: 'Opptak', en: 'Admission' },
    registerTrial: { nb: 'Registrer opptaksprøve', nn: 'Registrer opptaksprøve', en: 'Register an admission trial' },
    howToRegister: {
        nb: 'Velg prøven som skal registreres, og les av Omega-ID eller søk opp soellen.',
        nn: 'Vel prøva som skal registrerast, og les av Omega-ID eller søk opp soellen.',
        en: 'Choose the trial to register, and scan an Omega-ID or search for the soelle.',
    },
    membershipStatus: { nb: 'Medlemsstatus', nn: 'Medlemsstatus', en: 'Membership status' },
    howToSeeTrials: {
        nb: 'Søk opp en bruker for å se hvilke prøver de har tatt, og for å endre medlemskapet deres.',
        nn: 'Søk opp ein brukar for å sjå kva prøver dei har teke, og for å endre medlemskapet deira.',
        en: 'Search for a user to see which trials they have taken, and to change their membership.',
    },
    mayNotSearchUsers: {
        nb: 'Du mangler tilgangen «Les bruker», og kan derfor ikke søke opp brukere her.',
        nn: 'Du manglar tilgangen «Les bruker», og kan derfor ikkje søkje opp brukarar her.',
        en: 'You do not have the permission "Les bruker", so you cannot search for users here.',
    },
} satisfies Texts
