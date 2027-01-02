import type { SpecialOidcRoleDeclaration } from '@/services/auth/oidc/roles/subservice/types'

export const readDetailsRole = {
    special: 'STATUS_READ_DETAILS',
    description: 'Se delene av hver sjekk på statussiden, med feilene deres, og det i statusen som ikke er åpent for alle',
    administersBy: 'STATUS_ADMIN',
    alwaysHas: 'STATUS_ADMIN',
} as const satisfies SpecialOidcRoleDeclaration

export const writeNoticesRole = {
    special: 'STATUS_WRITE_NOTICES',
    description: 'Skrive og fjerne meldingene alle ser på statussiden',
    administersBy: 'STATUS_ADMIN',
    alwaysHas: 'STATUS_ADMIN',
} as const satisfies SpecialOidcRoleDeclaration
