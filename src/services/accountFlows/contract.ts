import { siteNameSchema } from '@/lib/sites/site'
import { userDataFieldSchemas, userPasswordSchema } from '@/services/users/schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import { z } from 'zod'
import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'

const token = z.object({ token: z.string() })

/**
 * Choosing a password by mail and changing an email with verification, the same steps for every kind
 * of account. A kind implements it whole in its own contract, with no implementation params, since
 * a token names the account.
 */
export const accountFlowsContract = defineSubContract('accountFlows', {
    verifyResetPasswordToken: { params: token },
    // A company user's password is held to what a user's is.
    resetPassword: { params: token, data: userPasswordSchema, returns: returns<{ accountId: number }>() },
    sendResetPasswordEmail: {
        params: z.object({ site: siteNameSchema }),
        data: userDataFieldSchemas.pick({ email: true }),
        returns: returns<string>(),
    },
    verifyEmail: { params: token, returns: returns<VerifiedAccount>() },
})

/**
 * An account whose email was just verified, as every kind hands it back. A user's says when they
 * accepted the terms, and a company user has none.
 */
export type VerifiedAccount = { id: number, email: string, acceptedTerms?: Date | null }

/** The authorizer a kind gives each flow: one that needs no data, since the token is checked by the operation. */
export type AccountFlowAuthorizer = RequireBuilder<Record<never, never>, never, UserGuaranteeOption, UserGuaranteeOption>
