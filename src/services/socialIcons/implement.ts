import '@ow-server-only'
import { socialIconsContract } from './contract'
import { socialIconsOperations } from './operations'
import { ownedSocialIcons } from './ownedSocialIcons'
import { defineSubOperation } from '@/services/serviceOperation'
import type { SpecialSocialIcons } from '@/prisma-generated-pn-types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { ImplementedEntry } from '@/services/serviceContract'

/**
 * The operations of the special social icons a service owns, from its implementation of
 * `socialIconsContract`. Both reach the row of `special` alone, which is the ownership check. The
 * row is made by the first save, and icons with no row have no links.
 */
export function implementSpecialSocialIcons<ReadMark, UpdateMark>(
    socialIcons: ImplementedSpecialSocialIcons<ReadMark, UpdateMark>,
    { special }: { special: SpecialSocialIcons },
) {
    return {
        read: defineSubOperation(socialIconsContract.read, {
            read: true,
            operation: async () => ownedSocialIcons(
                await socialIconsOperations.internal.readSpecial.internalCall({ params: { special } }),
            ),
        }).implement(socialIcons.read, { ownershipCheck: () => true }),

        update: defineSubOperation(socialIconsContract.update, {
            read: false,
            operation: async ({ prisma, data }) => {
                await prisma.socialIcons.upsert({
                    where: { special },
                    create: { ...data, special },
                    update: data,
                })
            },
        }).implement(socialIcons.update, { ownershipCheck: () => true }),
    } as const
}

type DatalessAuthorizer = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>

type ImplementedSpecialSocialIcons<ReadMark, UpdateMark> = {
    readonly read: ImplementedEntry<typeof socialIconsContract.read, ReadMark, DatalessAuthorizer, undefined>,
    readonly update: ImplementedEntry<typeof socialIconsContract.update, UpdateMark, DatalessAuthorizer, undefined>,
}
