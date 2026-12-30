import { oidcDataFieldSchemas, oidcParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const oidcContract = defineContract('oidc', {
    /**
     * For the login session it is asked from and no other: a code hands it on, whoever it is of. A client
     * for users alone gets none for a company user.
     */
    issueCode: {
        params: oidcParamsFieldSchemas.pick({
            clientId: true,
            redirectUri: true,
            responseType: true,
            scope: true,
            state: true,
            nonce: true,
            codeChallenge: true,
            codeChallengeMethod: true,
            provider: true,
            sid: true,
        }),
        authorizer: Require
            .loginSession({ errorMessage: 'Logg inn for å fortsette' })
            .ownership<{ forUsersAlone: boolean }>(
                ({ session, forUsersAlone }) => !forUsersAlone || session.user !== null,
                { errorMessage: 'Bare en bruker på Omegaveven kan logge inn her' },
            ),
    },
    /** No session takes part: the code, bound to the client and proved with the verifier, is the credential. */
    exchangeCode: {
        params: oidcParamsFieldSchemas.pick({
            clientId: true,
            redirectUri: true,
            code: true,
            codeVerifier: true,
        }),
        authorizer: Require.nothing(),
    },
    /** The code again, and the secret of a client that has one, which the operation checks as it spends the code. */
    token: {
        data: oidcDataFieldSchemas.pick({
            grantType: true,
            clientId: true,
            clientSecret: true,
            authorization: true,
            redirectUri: true,
            code: true,
            codeVerifier: true,
        }),
        authorizer: Require.nothing(),
    },
    /** The access token is the credential. */
    userinfo: {
        params: oidcParamsFieldSchemas.pick({
            accessToken: true,
        }),
        authorizer: Require.nothing(),
    },
    /** Logging out is for everyone, signed in or not. The login session it ends has an authorizer of its own. */
    endSession: {
        params: oidcParamsFieldSchemas.pick({
            postLogoutRedirectUri: true,
        }).extend({ sid: oidcParamsFieldSchemas.shape.sid.nullable() }),
        authorizer: Require.nothing(),
    },
    /** The documents are public, as the protocol has them. */
    discovery: {
        authorizer: Require.nothing(),
    },
    jwks: {
        authorizer: Require.nothing(),
    },
})
