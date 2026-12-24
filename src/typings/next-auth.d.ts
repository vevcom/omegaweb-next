import 'next-auth'
import 'next-auth/adapters'

import type { MembershipFiltered } from '@/services/groups/types'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'
import type { CompanyUserOfSession } from '@/services/careers/companies/users/types'

declare module 'next-auth' {
    // Normally we dissallow typing with empty objects, but in this case we
    // need to extend the User object with additional properties. The User
    // object is defined in next-auth, and we need to extend it with the
    // properties from UserFiltered. So for this case we allow it.
    //
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface User extends Partial<UserFiltered> {}

    // A session belongs to a user or to a company user, never to both. See `Session.fromToken`.
    interface Session {
        user: UserFiltered | null,
        companyUser: CompanyUserOfSession | null,
        permissions: Permission[],
        memberships: MembershipFiltered[],
    }
}

declare module 'next-auth/jwt' {
    interface JWT {
        // 'company-credentials' is the login of a company user, and the only one that gives a
        // token with a company user and no user.
        provider: 'credentials' | 'feide' | 'company-credentials',
        user: UserFiltered | null,
        companyUser: CompanyUserOfSession | null,
        permissions: Permission[],
        memberships: MembershipFiltered[],
        // The id of the login session the token is of, and its count when what the token holds was read.
        // See `LoginSession`.
        sid: string,
        contentRevision: number,
        // When the login session was last read, in milliseconds since epoch. See `revocationCheckMaxAge`.
        checkedAt: number,
        // When the permissions and memberships above were read, in milliseconds since epoch.
        permissionsReadAt: number,
    }
}
