import type { Texts } from '@/lib/languages'

export const texts = {
    everyone: { nb: 'Alle', nn: 'Alle', en: 'Everyone' },
    nobody: { nb: 'Ingen', nn: 'Ingen', en: 'Nobody' },
    who: { nb: 'Hvem', nn: 'Kven', en: 'Who' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
    removeNamed: (name: string) => ({ nb: `Fjern ${name}`, nn: `Fjern ${name}`, en: `Remove ${name}` }),

    unknownGroup: (id: number) => ({ nb: `gruppe #${id}`, nn: `gruppe #${id}`, en: `group #${id}` }),
    ofOrder: (order: number | string) => ({ nb: `${order}. orden`, nn: `${order}. orden`, en: `order ${order}` }),
    ofAllOrders: { nb: 'alle ordener', nn: 'alle ordenar', en: 'all orders' },
    active: { nb: 'aktive', nn: 'aktive', en: 'active' },
    administrators: { nb: 'administratorer', nn: 'administratorar', en: 'administrators' },
    activeAdministrators: {
        nb: 'aktive administratorer',
        nn: 'aktive administratorar',
        en: 'active administrators',
    },
    or: { nb: ' eller ', nn: ' eller ', en: ' or ' },
    whoAreAlsoIn: { nb: ' som også er i ', nn: ' som òg er i ', en: ' who are also in ' },

    oneClassAtATime: {
        nb: 'Ingen går i to klasser samtidig. Skal begge klassene med, legg dem i samme liste.',
        nn: 'Ingen går i to klassar samtidig. Skal begge klassane med, legg dei i same liste.',
        en: 'Nobody is in two years at once. To include both years, put them in the same list.',
    },
    oneMembershipAtATime: {
        nb: 'Ingen har to medlemskap i Omega samtidig. Skal begge med, legg dem i samme liste.',
        nn: 'Ingen har to medlemskap i Omega samtidig. Skal begge med, legg dei i same liste.',
        en: 'Nobody has two memberships in Omega at once. To include both, put them in the same list.',
    },
    noActiveInOrder: (group: { name: string, order: number }, order: number) => ({
        nb: `Ingen i ${group.name} er aktive i ${order}. orden, siden bare de i gruppens nåværende orden, `
            + `${group.order}., er aktive. Velg ${group.order}. orden eller ta bort «Bare aktive».`,
        nn: `Ingen i ${group.name} er aktive i ${order}. orden, sidan berre dei i den noverande ordenen til gruppa, `
            + `${group.order}., er aktive. Vel ${group.order}. orden eller ta bort «Berre aktive».`,
        en: `Nobody in ${group.name} is active in order ${order}, since only those in the group's current order, `
            + `${group.order}, are active. Choose order ${group.order} or remove "Only active".`,
    }),

    membership: { nb: 'Medlemskap', nn: 'Medlemskap', en: 'Membership' },
    class: { nb: 'Klasse', nn: 'Klasse', en: 'Year' },
    committee: { nb: 'Komité', nn: 'Komité', en: 'Committee' },
    interestGroup: { nb: 'Interessegruppe', nn: 'Interessegruppe', en: 'Interest group' },
    studyProgramme: { nb: 'Studieretning', nn: 'Studieretning', en: 'Study programme' },
    otherGroups: { nb: 'Andre grupper', nn: 'Andre grupper', en: 'Other groups' },
    revueSubGroup: { nb: 'Revyundergruppe', nn: 'Revyundergruppe', en: 'Revue subgroup' },

    chooseMemberships: {
        nb: 'Velg orden, og om bare de aktive eller administratorene gjelder',
        nn: 'Vel orden, og om berre dei aktive eller administratorane gjeld',
        en: 'Choose the order, and whether only the active members or the administrators count',
    },
    order: { nb: 'Orden', nn: 'Orden', en: 'Order' },
    allOrders: { nb: 'Alle ordener', nn: 'Alle ordenar', en: 'All orders' },
    onlyActive: { nb: 'Bare aktive', nn: 'Berre aktive', en: 'Only active' },
    onlyAdministrators: { nb: 'Bare administratorer', nn: 'Berre administratorar', en: 'Only administrators' },

    chooseAGroup: { nb: 'Velg minst én gruppe.', nn: 'Vel minst éi gruppe.', en: 'Choose at least one group.' },
    nobodyYet: {
        nb: 'Ingen slipper inn ennå. Velg minst én gruppe.',
        nn: 'Ingen slepp inn enno. Vel minst éi gruppe.',
        en: 'Nobody gets in yet. Choose at least one group.',
    },
    certainGroups: { nb: 'Bestemte grupper', nn: 'Bestemte grupper', en: 'Certain groups' },
    and: { nb: 'og', nn: 'og', en: 'and' },
    mustBeIn: { nb: 'Må være i', nn: 'Må vere i', en: 'Must be in' },
    mustBeInOneOf: { nb: 'Må være i én av disse', nn: 'Må vere i éi av desse', en: 'Must be in one of these' },
    addGroup: { nb: 'Legg til gruppe', nn: 'Legg til gruppe', en: 'Add a group' },
    mustAlsoBeIn: { nb: 'Og må også være i', nn: 'Og må òg vere i', en: 'And must also be in' },
} satisfies Texts
