import {
    implementAccountFlowComponents,
    implementAccountFlowSubmitters,
} from '@/components/AccountFlows/AccountFlowComponents'
import { Form } from '@/components/Form/Declared/Form'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { companyUserAuthCapabilities } from '@/capabilities/careers/companies/users/auth/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import { implementAccountFlows } from '@/services/accountFlows/implement'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { appHref } from '@/lib/sites/href'
import { z } from 'zod'
import type { AccountKind } from '@/services/accountFlows/implement'
import type { SiteName } from '@/lib/sites/site'
import type { Awaitable } from '@/lib/awaitable'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Account = { id: number, email: string, firstname: string }
declare const kind: AccountKind<Account>
declare const kindGivingTheEmailAlone: Omit<AccountKind<Account>, 'writeVerifiedEmail' | 'notifyEmailChanged'> & {
    writeVerifiedEmail: (...args: Parameters<AccountKind<Account>['writeVerifiedEmail']>) => Awaitable<{ email: string }>,
    notifyEmailChanged: (verified: { email: string }, oldEmail: string) => Awaitable<void>,
}

const nothing = Require.nothing()
const ownerContract = defineContract('owner', {
    accountFlows: accountFlowsContract.implement({
        authorizers: {
            verifyResetPasswordToken: nothing,
            resetPassword: nothing,
            sendResetPasswordEmail: nothing,
            verifyEmail: nothing,
        },
    }),
})
const visibilityOwner = defineContract('visibilityOwner', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: z.object({ id: z.number() }),
        authorizers: { readDoubleLevelMatrix: nothing, updateRegularLevel: nothing, updateAdminLevel: nothing },
    }),
})

// The operations, from a kind's implementation of the sub-contract.

implementAccountFlows(ownerContract.accountFlows, kind)
// @ts-expect-error A kind whose verified account is of another shape than the entry says.
implementAccountFlows(ownerContract.accountFlows, kindGivingTheEmailAlone)
// @ts-expect-error The implementation of another sub-contract.
implementAccountFlows(visibilityOwner.visibility, kind)

const kindNeedingTheUser = defineContract('kindNeedingTheUser', {
    accountFlows: accountFlowsContract.implement({
        authorizers: {
            verifyResetPasswordToken: Require.userId(),
            resetPassword: Require.userId(),
            sendResetPasswordEmail: Require.userId(),
            verifyEmail: Require.userId(),
        },
    }),
})
// @ts-expect-error Rules that need data, which no flow gives, since the token names the account.
implementAccountFlows(kindNeedingTheUser.accountFlows, kind)

// Two kinds' implementations of the very same rules, as the user's and the company user's are, told apart by their names.

const otherKindContract = defineContract('otherKind', {
    accountFlows: accountFlowsContract.implement({
        authorizers: {
            verifyResetPasswordToken: nothing,
            resetPassword: nothing,
            sendResetPasswordEmail: nothing,
            verifyEmail: nothing,
        },
    }),
})
const ownerFlows = implementAccountFlows(ownerContract.accountFlows, kind)
const otherKindFlows = implementAccountFlows(otherKindContract.accountFlows, kind)

defineCapabilities(ownerContract, { accountFlows: { resetPassword: makeAction(ownerFlows.resetPassword) } })
defineCapabilities(ownerContract, {
    // @ts-expect-error The action of the other kind's flow.
    accountFlows: { resetPassword: makeAction(otherKindFlows.resetPassword) },
})

declare function showUserResetPassword(capability: typeof authCapabilities.accountFlows.resetPassword): void
showUserResetPassword(authCapabilities.accountFlows.resetPassword)
// @ts-expect-error The company user's capability where the user's is named.
showUserResetPassword(companyUserAuthCapabilities.accountFlows.resetPassword)

// The forms, from the capabilities of a kind's implementation.

const wording = {
    site: (): SiteName => 'OMEGAWEB',
    resetPasswordForm: { title: 'Velg passord', submitText: 'Lagre' },
    afterPasswordChosen: { navigate: () => appHref('/login') },
    EmailVerified: ({ account }: { account: { email: string } }) => account.email,
}

implementAccountFlowSubmitters(authCapabilities.accountFlows)
// Not refused, since the factory takes every kind's: one kind's capabilities in the other kind's binding.
implementAccountFlowSubmitters(companyUserAuthCapabilities.accountFlows)

// @ts-expect-error The capabilities of another sub-contract's implementation.
implementAccountFlowSubmitters(newsCapabilities.visibility)

const token = z.object({ token: z.string() })
const plainContract = defineContract('plain', {
    resetPassword: { params: token, data: accountFlowsContract.resetPassword.data, authorizer: Require.nothing() },
    sendResetPasswordEmail: {
        params: accountFlowsContract.sendResetPasswordEmail.params,
        data: accountFlowsContract.sendResetPasswordEmail.data,
        authorizer: Require.nothing(),
    },
    verifyEmail: { params: token, authorizer: Require.nothing() },
    verifyResetPasswordToken: { params: token, authorizer: Require.nothing() },
})
const plainCapabilities = defineCapabilities(plainContract, {
    resetPassword: makeAction(defineOperation(plainContract.resetPassword, { operation: () => ({ accountId: 1 }) })),
    sendResetPasswordEmail: makeAction(defineOperation(plainContract.sendResetPasswordEmail, {
        operation: ({ data }) => data.email,
    })),
    verifyEmail: makeAction(defineOperation(plainContract.verifyEmail, { operation: () => ({ id: 1, email: '' }) })),
})
// @ts-expect-error A plain contract's capabilities, of the same keys, schemas and results.
implementAccountFlowSubmitters(plainCapabilities)

const { resetPassword, sendResetPasswordEmail, verifyResetPasswordToken } = authCapabilities.accountFlows
// @ts-expect-error A group that leaves out a flow its UI submits.
implementAccountFlowSubmitters({ resetPassword, sendResetPasswordEmail, verifyResetPasswordToken })

const components = implementAccountFlowComponents(wording)

implementAccountFlowComponents({
    ...wording,
    // @ts-expect-error What a verified email shows reads only what the entry says a verified account is.
    EmailVerified: ({ account }: { account: { username: string } }) => account.username,
})

implementAccountFlowComponents({
    ...wording,
    // @ts-expect-error The capabilities are implemented apart from the wording.
    capabilities: authCapabilities.accountFlows,
})

const submitters = Form.boundSubmitters(implementAccountFlowSubmitters(authCapabilities.accountFlows), {})

// @ts-expect-error The account flows take no rule data, since the token names the account.
Form.boundSubmitters(implementAccountFlowSubmitters(authCapabilities.accountFlows), { authorizerData: {} })

const { resetPassword: resetPasswordSubmitter } = implementAccountFlowSubmitters(authCapabilities.accountFlows)
const otherSubmitters = Form.boundSubmitters({ update: resetPasswordSubmitter }, {})

export const placed = <>
    <components.ResetPasswordForm submitters={submitters} mount={{}} token="token" email={null} />
    <components.VerifyEmail submitters={submitters} mount={{}} token="token" />
    {/* @ts-expect-error The submitters of another shape. */}
    <components.VerifyEmail submitters={otherSubmitters} mount={{}} token="token" />
    {/* @ts-expect-error The token is left out. */}
    <components.VerifyEmail submitters={submitters} mount={{}} />
</>
