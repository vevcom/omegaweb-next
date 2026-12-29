import type { Texts } from '@/lib/languages'

export const texts = {
    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    order: { nb: 'Orden', nn: 'Orden', en: 'Order' },
    activeMembers: { nb: 'Aktive medlemmer', nn: 'Aktive medlemmer', en: 'Active members' },
    noGroups: { nb: 'Ingen grupper', nn: 'Ingen grupper', en: 'No groups' },
    mustBeMigratedTo: (order: number) => ({
        nb: `står i en tidligere orden og må migreres til orden ${order}`,
        nn: `står i ein tidlegare orden og må migrerast til orden ${order}`,
        en: `is in an earlier order and must be migrated to order ${order}`,
    }),
    pensionedInTable: { nb: 'pensjonert', nn: 'pensjonert', en: 'retired' },

    title: { nb: 'Tittel', nn: 'Tittel', en: 'Title' },
    status: { nb: 'Status', nn: 'Status', en: 'Status' },
    administrator: { nb: 'Administrator', nn: 'Administrator', en: 'Administrator' },
    inactive: { nb: 'Inaktiv', nn: 'Inaktiv', en: 'Inactive' },
    member: { nb: 'Medlem', nn: 'Medlem', en: 'Member' },
    orderOfMembers: { nb: 'Rekkefølge', nn: 'Rekkjefølgje', en: 'Order of the members' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    makeAdmin: { nb: 'Gjør til admin', nn: 'Gjer til admin', en: 'Make admin' },
    removeAdmin: { nb: 'Fjern admin', nn: 'Fjern admin', en: 'Remove admin' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
    delete: { nb: 'Slett', nn: 'Slett', en: 'Delete' },
    deleteActiveQuestion: (name: string, order: number) => ({
        nb: `Slette medlemskapet til ${name} i orden ${order} for godt? `
            + `Har ${name} gått ut av gruppen, bruk «Fjern» i stedet: da står medlemskapet igjen i gruppens historikk. `
            + '«Slett» er for et medlemskap som aldri skulle vært der, og kan ikke angres.',
        nn: `Slette medlemskapet til ${name} i orden ${order} for godt? `
            + `Har ${name} gått ut av gruppa, bruk «Fjern» i staden: då står medlemskapet att i historikken til gruppa. `
            + '«Slett» er for eit medlemskap som aldri skulle ha vore der, og kan ikkje angrast.',
        en: `Delete the membership of ${name} in order ${order} for good? `
            + `If ${name} has left the group, use "Remove" instead: the membership then stays in the history of the group. `
            + '"Delete" is for a membership that should never have been there, and cannot be undone.',
    }),
    deleteInactiveQuestion: (name: string, order: number) => ({
        nb: `Slette medlemskapet til ${name} i orden ${order} for godt? `
            + 'Det er inaktivt og står i gruppens historikk. '
            + '«Slett» er for et medlemskap som aldri skulle vært der, og kan ikke angres.',
        nn: `Slette medlemskapet til ${name} i orden ${order} for godt? `
            + 'Det er inaktivt og står i historikken til gruppa. '
            + '«Slett» er for eit medlemskap som aldri skulle ha vore der, og kan ikkje angrast.',
        en: `Delete the membership of ${name} in order ${order} for good? `
            + 'It is inactive and is part of the history of the group. '
            + '"Delete" is for a membership that should never have been there, and cannot be undone.',
    }),

    ownOrder: (order: number) => ({
        nb: `${order} (gruppens orden)`,
        nn: `${order} (ordenen til gruppa)`,
        en: `${order} (the group's order)`,
    }),
    showInactive: (order: number) => ({
        nb: `Vis også de inaktive i orden ${order}`,
        nn: `Vis òg dei inaktive i orden ${order}`,
        en: `Also show the inactive members in order ${order}`,
    }),
    orderIsHistory: (order: number, groupOrder: number) => ({
        nb: `Orden ${order} er historikk - gruppen selv står i orden ${groupOrder}. `
            + 'Medlemmer som legges til her blir lagt til som inaktive medlemskap.',
        nn: `Orden ${order} er historikk - gruppa sjølv står i orden ${groupOrder}. `
            + 'Medlemmer som blir lagde til her, blir lagde til som inaktive medlemskap.',
        en: `Order ${order} is history - the group itself is in order ${groupOrder}. `
            + 'Members added here are added as inactive memberships.',
    }),
    noActiveMembers: (order: number) => ({
        nb: `Gruppen har ingen aktive medlemmer i orden ${order}.`,
        nn: `Gruppa har ingen aktive medlemmer i orden ${order}.`,
        en: `The group has no active members in order ${order}.`,
    }),
    noMemberships: (order: number) => ({
        nb: `Gruppen har ingen medlemskap i orden ${order}.`,
        nn: `Gruppa har ingen medlemskap i orden ${order}.`,
        en: `The group has no memberships in order ${order}.`,
    }),

    newMembers: { nb: 'Nye medlemmer', nn: 'Nye medlemmer', en: 'New members' },
    addUsers: (count: number, order: number) => ({
        nb: `Legg til ${count} bruker(e) i orden ${order}`,
        nn: `Legg til ${count} ${count === 1 ? 'brukar' : 'brukarar'} i orden ${order}`,
        en: `Add ${count} ${count === 1 ? 'user' : 'users'} to order ${order}`,
    }),
    addMembersToOrder: (order: number) => ({
        nb: `Legg til medlemmer i orden ${order}`,
        nn: `Legg til medlemmer i orden ${order}`,
        en: `Add members to order ${order}`,
    }),
    addMembersToAnotherOrder: {
        nb: 'Legg til medlemmer i en annen orden',
        nn: 'Legg til medlemmer i ein annan orden',
        en: 'Add members to another order',
    },
    chooseOrderUpTo: (groupOrder: number) => ({
        nb: `Velg en orden til og med gruppens egen, ${groupOrder}.`,
        nn: `Vel ein orden til og med den gruppa sjølv står i, ${groupOrder}.`,
        en: `Choose an order up to and including the group's own, ${groupOrder}.`,
    }),
    inactiveInEarlierOrder: {
        nb: 'I en tidligere orden blir medlemmene lagt til som inaktive medlemskap.',
        nn: 'I ein tidlegare orden blir medlemmene lagde til som inaktive medlemskap.',
        en: 'In an earlier order the members are added as inactive memberships.',
    },
    orderOutOfRange: (groupOrder: number) => ({
        nb: `Ordenen må være et helt tall fra 1 til ${groupOrder}.`,
        nn: `Ordenen må vere eit heilt tal frå 1 til ${groupOrder}.`,
        en: `The order must be a whole number from 1 to ${groupOrder}.`,
    }),

    membersToKeep: {
        nb: 'Medlemmer som blir med videre',
        nn: 'Medlemmer som blir med vidare',
        en: 'Members who are carried over',
    },
    needsNoMigration: (order: number) => ({
        nb: `Gruppen er i orden ${order} og trenger ingen migrering.`,
        nn: `Gruppa er i orden ${order} og treng inga migrering.`,
        en: `The group is in order ${order} and needs no migration.`,
    }),
    howToMigrate: (groupOrder: number, currentOrder: number) => ({
        nb: `Gruppen står i orden ${groupOrder}, mens Omega er i orden ${currentOrder}. `
            + 'Velg hvem som skal være med videre, og hvem av dem som skal være admin i den nye ordenen. '
            + `De som ikke velges beholder medlemskapet sitt i orden ${groupOrder}, men det blir satt inaktivt.`,
        nn: `Gruppa står i orden ${groupOrder}, medan Omega er i orden ${currentOrder}. `
            + 'Vel kven som skal vere med vidare, og kven av dei som skal vere admin i den nye ordenen. '
            + `Dei som ikkje blir valde, beheld medlemskapet sitt i orden ${groupOrder}, men det blir sett inaktivt.`,
        en: `The group is in order ${groupOrder}, while Omega is in order ${currentOrder}. `
            + 'Choose who is to be carried over, and which of them are to be admins in the new order. '
            + `Those who are not chosen keep their membership in order ${groupOrder}, but it is made inactive.`,
    }),
    carriedOver: (kept: number, candidates: number, order: number) => ({
        nb: `${kept} av ${candidates} blir med videre til orden ${order}`,
        nn: `${kept} av ${candidates} blir med vidare til orden ${order}`,
        en: `${kept} of ${candidates} will be carried over to order ${order}`,
    }),
    asAdmin: (count: number) => ({
        nb: `${count} som admin`,
        nn: `${count} som admin`,
        en: `${count} as ${count === 1 ? 'admin' : 'admins'}`,
    }),
    adminRequired: (order: number) => ({
        nb: `Minst ett medlem må være admin i orden ${order}.`,
        nn: `Minst eitt medlem må vere admin i orden ${order}.`,
        en: `At least one member must be an admin in order ${order}.`,
    }),

    pensioned: { nb: 'Pensjonert', nn: 'Pensjonert', en: 'Retired' },
    isPensioned: (name: string) => ({
        nb: `${name} er pensjonert. Gruppen har ingen aktive medlemmer, kan ikke endres, `
            + 'og holder ikke igjen inkrementering av Omega.',
        nn: `${name} er pensjonert. Gruppa har ingen aktive medlemmer, kan ikkje endrast, `
            + 'og held ikkje att inkrementering av Omega.',
        en: `${name} is retired. The group has no active members, cannot be changed, `
            + 'and does not keep Omega from moving on to the next order.',
    }),
    whatPensioningDoes: {
        nb: 'En gruppe som har gått ut av tiden kan pensjoneres i stedet for å migreres videre. '
            + 'Alle aktive medlemskap blir satt inaktive, gruppen kan ikke lenger endres, og den '
            + 'teller ikke lenger med i kravene for å inkrementere Omega.',
        nn: 'Ei gruppe som har gått ut av tida, kan pensjonerast i staden for å bli migrert vidare. '
            + 'Alle aktive medlemskap blir sette inaktive, gruppa kan ikkje lenger endrast, og ho '
            + 'tel ikkje lenger med i krava for å inkrementere Omega.',
        en: 'A group that has run its course can be retired instead of being migrated. '
            + 'All active memberships are made inactive, the group can no longer be changed, and it '
            + 'no longer counts towards the requirements for moving Omega on to the next order.',
    },
    pensionGroup: { nb: 'Pensjoner gruppen', nn: 'Pensjoner gruppa', en: 'Retire the group' },
    restoreGroup: { nb: 'Gjenopprett gruppen', nn: 'Gjenopprett gruppa', en: 'Restore the group' },
} satisfies Texts
