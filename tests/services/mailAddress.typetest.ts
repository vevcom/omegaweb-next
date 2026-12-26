import { Require } from '@/auth/authorizer/Require'
import { mailAddressContract } from '@/services/mail/address/contract'
import { implementMailAddressOperations } from '@/services/mail/address/implement'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'
import type { MailAddress } from '@/prisma-generated-pn-types'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

declare const readMailAddress: () => Promise<MailAddress | null>

const theUser = Require.userId()
const usersAdmin = Require.permission('USERS_ADMIN')
const owner = defineContract('mailAddressTestOwner', {
    mailAddress: mailAddressContract.implement({
        implementationParams: z.object({ userId: z.number() }),
        authorizers: { read: theUser, update: usersAdmin, updateForwarding: theUser },
    }),
})
const ownUser = ({ implementationParams }: { implementationParams: { userId: number } }) => ({
    userId: implementationParams.userId,
})

// Each entry is given the data its authorizer needs, and none to an authorizer that needs none.
implementMailAddressOperations(owner.mailAddress, {
    readMailAddress,
    read: { authorizerData: ownUser },
    update: {},
    updateForwarding: { authorizerData: ownUser },
})

implementMailAddressOperations(owner.mailAddress, {
    readMailAddress,
    read: { authorizerData: ownUser },
    // @ts-expect-error Data for an authorizer that needs none.
    update: { authorizerData: ownUser },
    updateForwarding: { authorizerData: ownUser },
})

implementMailAddressOperations(owner.mailAddress, {
    readMailAddress,
    // @ts-expect-error No data for the read, whose authorizer needs the user.
    read: {},
    update: {},
    updateForwarding: { authorizerData: ownUser },
})

implementMailAddressOperations(owner.mailAddress, {
    readMailAddress,
    read: { authorizerData: ownUser },
    update: {},
    // @ts-expect-error Data of another shape than the authorizer needs.
    updateForwarding: { authorizerData: () => ({ groupId: 1 }) },
})

const visibilityOwner = defineContract('mailAddressTestVisibilityOwner', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: z.object({ userId: z.number() }),
        authorizers: { readDoubleLevelMatrix: usersAdmin, updateRegularLevel: usersAdmin, updateAdminLevel: usersAdmin },
    }),
})

implementMailAddressOperations(
    // @ts-expect-error The implementation of another sub-contract.
    visibilityOwner.visibility,
    { readMailAddress, read: {}, update: {}, updateForwarding: {} },
)
