import type { Permission, SpecialOidcRole } from '@/prisma-generated-pn-types'

/** What the service that owns a special role says of it. Its name is that of `special`. */
export type SpecialOidcRoleDeclaration = {
    special: SpecialOidcRole,
    description: string,
    /** The permission that may choose which groups have the role. */
    administersBy: Permission,
    /** Everyone with this permission has the role, whatever its groups. */
    alwaysHas: Permission,
}
