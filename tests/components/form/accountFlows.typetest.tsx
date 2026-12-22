import { implementAccountFlowComponents } from '@/components/AccountFlows/AccountFlowComponents'
import { authClientCapabilities } from '@/capabilities/auth/clientCapabilities'
import { companyUserAuthClientCapabilities } from '@/capabilities/careers/companies/users/auth/clientCapabilities'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { companyUserAuthCapabilities } from '@/capabilities/careers/companies/users/auth/capabilities'
import { Require } from '@/auth/authorizer/Require'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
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

const resetOnly = defineCapabilities(ownerContract, {
    accountFlows: { resetPassword: makeAction(ownerFlows.resetPassword) },
})
defineCapabilities(ownerContract, {
    // @ts-expect-error The action of the other kind's flow.
    accountFlows: { resetPassword: makeAction(otherKindFlows.resetPassword) },
})

declare function showUserResetPassword(capability: typeof authCapabilities.accountFlows.resetPassword): void
showUserResetPassword(authCapabilities.accountFlows.resetPassword)
// @ts-expect-error The company user's capability where the user's is named.
showUserResetPassword(companyUserAuthCapabilities.accountFlows.resetPassword)

// The forms, given the capabilities of a kind's implementation, which need nothing bound.

const wording = {
    site: (): SiteName => 'OMEGAWEB',
    resetPasswordForm: { title: 'Velg passord', submitText: 'Lagre' },
    afterPasswordChosen: { navigate: () => appHref('/login') },
    EmailVerified: ({ account }: { account: { email: string } }) => account.email,
}

const components = implementAccountFlowComponents(wording)

implementAccountFlowComponents({
    ...wording,
    // @ts-expect-error What a verified email shows reads only what the entry says a verified account is.
    EmailVerified: ({ account }: { account: { username: string } }) => account.username,
})

implementAccountFlowComponents({
    ...wording,
    // @ts-expect-error The capabilities are given to the components apart from the wording.
    capabilities: authCapabilities.accountFlows,
})

// @ts-expect-error The account flows take no rule data, since the token names the account.
ClientCapabilities.bind(ClientCapabilities.under(authClientCapabilities, 'accountFlows'), { authorizerData: {} })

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

const { resetPassword, sendResetPasswordEmail, verifyResetPasswordToken } = authCapabilities.accountFlows
const visibilityLevels = { visibility: EMPTY_VISIBILITY }
const userFlows = ClientCapabilities.under(authClientCapabilities, 'accountFlows')
const companyUserFlows = ClientCapabilities.under(companyUserAuthClientCapabilities, 'accountFlows')
const testClientCapabilities = ClientCapabilities.from({
    plain: plainCapabilities,
    leavingOutAFlow: { resetPassword, sendResetPasswordEmail, verifyResetPasswordToken },
    resetOnly: resetOnly.accountFlows,
    anotherFlowAtVerifyEmail: { ...authCapabilities.accountFlows, verifyEmail: resetPassword },
})

export const placed = <>
    <components.ResetPasswordForm capabilities={userFlows} mount={{}} token="token" email={null} />
    <components.VerifyEmail capabilities={userFlows} mount={{}} token="token" />
    <components.SendResetPasswordEmailForm capabilities={userFlows} mount={{}} />
    {/* Not refused, since the components take every kind's: one kind's capabilities in the other kind's wording. */}
    <components.VerifyEmail capabilities={companyUserFlows} mount={{}} token="token" />
</>

export const refused = <>
    <components.VerifyEmail
        // @ts-expect-error The capabilities of another sub-contract's implementation, whose entries are others.
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'visibility'), {
            implementationParams: { id: 1 },
            authorizerData: {
                readDoubleLevelMatrix: visibilityLevels,
                updateRegularLevel: visibilityLevels,
                updateAdminLevel: visibilityLevels,
            },
        })}
        mount={{}}
        token="token"
    />
    <components.VerifyEmail
        // @ts-expect-error A plain contract's capabilities, of the same keys, schemas and results.
        capabilities={ClientCapabilities.under(testClientCapabilities, 'plain')}
        mount={{}}
        token="token"
    />
    <components.VerifyEmail
        // @ts-expect-error A group that leaves out a flow its UI submits.
        capabilities={ClientCapabilities.under(testClientCapabilities, 'leavingOutAFlow')}
        mount={{}}
        token="token"
    />
    <components.ResetPasswordForm
        // @ts-expect-error A kind given no action for flows its UI submits.
        capabilities={ClientCapabilities.under(testClientCapabilities, 'resetOnly')}
        mount={{}}
        token="token"
        email={null}
    />
    <components.VerifyEmail
        // @ts-expect-error Another flow's capability at the key of the email's verification.
        capabilities={ClientCapabilities.under(testClientCapabilities, 'anotherFlowAtVerifyEmail')}
        mount={{}}
        token="token"
    />
    {/* @ts-expect-error The capabilities as the service gives them, which ClientCapabilities.from did not make. */}
    <components.VerifyEmail capabilities={authCapabilities.accountFlows} mount={{}} token="token" />
    {/* @ts-expect-error The token is left out. */}
    <components.VerifyEmail capabilities={userFlows} mount={{}} />
</>
