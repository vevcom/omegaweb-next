import type { Texts } from '@/lib/languages'
import type { Permission } from '@/prisma-generated-pn-types'

/** What an authorizer refuses with when it is not given a message of its own. */
export const texts = {
    user: {
        nb: 'Du må være innlogget for å få tilgang',
        nn: 'Du må vere innlogga for å få tilgang',
        en: 'You must be signed in to get access',
    },
    noAccess: {
        nb: 'Du har ikke tilgang til denne ressursen',
        nn: 'Du har ikkje tilgang til denne ressursen',
        en: 'You do not have access to this resource',
    },
    noneConfigured: 'Ingen regler er konfigurert for denne autorisasjonen',
    permission: (permission: Permission) => ({
        nb: `Du trenger tillatelse '${permission}' for å få tilgang`,
        nn: `Du treng løyvet '${permission}' for å få tilgang`,
        en: `You need the permission '${permission}' to get access`,
    }),
    groupAdmin: (groupId: number) => ({
        nb: `Du må være gruppeleder for gruppe ${groupId} for å få tilgang`,
        nn: `Du må vere gruppeleiar for gruppe ${groupId} for å få tilgang`,
        en: `You must be the leader of group ${groupId} to get access`,
    }),
    companyUser: {
        nb: 'Du må være innlogget som bedrift for å få tilgang',
        nn: 'Du må vere innlogga som bedrift for å få tilgang',
        en: 'You must be signed in as a company to get access',
    },
    companyMember: {
        nb: 'Du må være bruker i bedriften for å få tilgang',
        nn: 'Du må vere brukar i bedrifta for å få tilgang',
        en: 'You must be a user of the company to get access',
    },
    companyAdmin: {
        nb: 'Du må være administrator for bedriften for å få tilgang',
        nn: 'Du må vere administrator for bedrifta for å få tilgang',
        en: 'You must be an administrator of the company to get access',
    },
    or: { nb: ' eller ', nn: ' eller ', en: ' or ' },
} satisfies Texts
