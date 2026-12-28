import '@ow-server-only'
import { socialIconsContract } from './contract'
import { socialIconsOperations } from './operations'
import { ownedSocialIcons } from './ownedSocialIcons'
import { defineSubOperation } from '@/services/serviceOperation'
import type { SpecialSocialIcons } from '@/prisma-generated-pn-types'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { AnyEntryAuthorizer, ImplementedEntry } from '@/services/serviceContract'
import type { AuthorizerDataConfig, PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { SocialIconsOwner, SocialInputs } from './types'
import type { z } from 'zod'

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
            operation: ({ prisma, data }) => saveSocialInputs(prisma, { special }, data),
        }).implement(socialIcons.update, { ownershipCheck: () => true }),
    } as const
}

/**
 * The update of the social icons each row of a service owns, from its implementation of
 * `socialIconsContract.update`. The implementation params name the owner by its column on
 * `SocialIcons`, so no other owner's row is reached. The owner reads the icons with its own row.
 */
export function implementSocialIconsUpdate<
    OwnerSchema extends z.ZodType<SocialIconsOwner>,
    UpdateAuthorizer extends AnyEntryAuthorizer,
    UpdateMark,
>(
    update: ImplementedEntry<SocialIconsUpdate, UpdateMark, UpdateAuthorizer, OwnerSchema>,
    authorizerDataConfig: AuthorizerDataConfig<
        SocialIconsUpdate['params'], SocialIconsUpdate['data'], UpdateAuthorizer, false, OwnerSchema
    >,
) {
    return defineSubOperation(socialIconsContract.update, {
        read: false,
        implementationParams: update.implementationParams,
        operation: ({ prisma, data, implementationParams }) => saveSocialInputs(prisma, implementationParams, data),
    }).implement(update, { ...authorizerDataConfig, ownershipCheck: () => true })
}

/** Makes the row at the first save, in one statement, so that two first saves at once make one. */
async function saveSocialInputs(
    prisma: PrismaPossibleTransaction<false>,
    owner: { special: SpecialSocialIcons } | SocialIconsOwner,
    inputs: Partial<SocialInputs>,
) {
    await prisma.socialIcons.upsert({ where: owner, create: { ...inputs, ...owner }, update: inputs })
}

type SocialIconsUpdate = typeof socialIconsContract.update

type DatalessAuthorizer = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>

type ImplementedSpecialSocialIcons<ReadMark, UpdateMark> = {
    readonly read: ImplementedEntry<typeof socialIconsContract.read, ReadMark, DatalessAuthorizer, undefined>,
    readonly update: ImplementedEntry<typeof socialIconsContract.update, UpdateMark, DatalessAuthorizer, undefined>,
}
