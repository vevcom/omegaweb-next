import { oidcDataFieldSchemas, oidcParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const oidcContract = defineContract('oidc', {
    /** The signed in user, and for themselves alone: a code says who they are. */
    issueCode: {
        params: oidcParamsFieldSchemas.pick({
            userId: true,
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
        authorizer: Require.userId({ errorMessage: 'Logg inn for å fortsette' }).loginSession(),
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
    token: {
        data: oidcDataFieldSchemas.pick({
            grantType: true,
            clientId: true,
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
