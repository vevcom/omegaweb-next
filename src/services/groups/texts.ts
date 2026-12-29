import type { Texts } from '@/lib/languages'

export const texts = {
    isPensioned: {
        nb: 'Gruppen er pensjonert og kan ikke endres. Gjenopprett den først.',
        nn: 'Gruppa er pensjonert og kan ikkje endrast. Gjenopprett ho først.',
        en: 'The group is retired and cannot be changed. Restore it first.',
    },
    isNotPensioned: {
        nb: 'Gruppen er ikke pensjonert og kan ikke gjenopprettes.',
        nn: 'Gruppa er ikkje pensjonert og kan ikkje gjenopprettast.',
        en: 'The group is not retired and cannot be restored.',
    },
    alreadyMigrated: {
        nb: 'Gruppen er allerede migrert til nåværende orden',
        nn: 'Gruppa er allereie migrert til den noverande ordenen',
        en: 'The group has already been migrated to the current order',
    },
    keptMustBeActiveMembers: (userIds: string) => ({
        nb: `Kan ikke beholde brukere som ikke er aktive medlemmer av gruppen: ${userIds}`,
        nn: `Kan ikkje behalde brukarar som ikkje er aktive medlemmer av gruppa: ${userIds}`,
        en: `Cannot keep users who are not active members of the group: ${userIds}`,
    }),
    adminRequired: (order: number) => ({
        nb: `Minst ett medlem må være admin i orden ${order}`,
        nn: `Minst eitt medlem må vere admin i orden ${order}`,
        en: `At least one member must be an admin in order ${order}`,
    }),
    orderNotReached: (groupOrder: number, order: number) => ({
        nb: `Gruppen står i orden ${groupOrder} og kan ikke ha medlemskap i orden ${order}`,
        nn: `Gruppa står i orden ${groupOrder} og kan ikkje ha medlemskap i orden ${order}`,
        en: `The group is in order ${groupOrder} and cannot have memberships in order ${order}`,
    }),
    titleRequired: { nb: 'Tittelen kan ikke være tom', nn: 'Tittelen kan ikkje vere tom', en: 'The title cannot be empty' },
    invalidState: {
        nb: 'Ånei, serveren er i en ugyldig tilstand. Kontakt en administrator.',
        nn: 'Å nei, tenaren er i ein ugyldig tilstand. Kontakt ein administrator.',
        en: 'Oh no, the server is in an invalid state. Contact an administrator.',
    },
} satisfies Texts
