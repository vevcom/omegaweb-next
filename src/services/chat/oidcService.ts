import '@ow-server-only'
import { chatAuth } from './constants'
import { chatUserOperations } from './users/operations'
import { Site } from '@/lib/sites/site'
import { implementSpecialOidcService } from '@/services/auth/oidc/implementSpecialService'
import { oidcLib } from '@/services/auth/oidc/lib'
import { OIDC_CHAT_ACCOUNT_SCOPE } from '@/services/auth/oidc/scopeNames'

/**
 * Where the chat's sign in, MAS, takes the code back: its callback for the provider it knows the
 * application as, which its config names by a ULID.
 */
const CHAT_CALLBACK_PATH = /^\/upstream\/callback\/[0-9A-HJKMNP-TV-Z]{26}$/

/**
 * The chat's sign in, named by its host. Signing in to it is how a user opts in to the chat: they
 * are given their account there before the code, so the token says who they are on the chat. It has
 * no site of its own.
 */
export const chatOidcService = implementSpecialOidcService({
    name: 'Chatten',
    listClients: () => (chatAuth ? [{
        clientId: chatAuth.host,
        callbackAddress: `${chatAuth.origin}/upstream/callback/<id>`,
    }] : []),
    findClient: clientId => (chatAuth?.host === clientId ? {
        id: chatAuth.host,
        acceptsRedirectUri: oidcLib.isCallbackOf(chatAuth.origin, CHAT_CALLBACK_PATH),
        site: Site.root,
        rendersSite: site => site.isRoot,
    } : null),
    scopes: ['openid', 'profile', 'email', OIDC_CHAT_ACCOUNT_SCOPE],
    forUsersAlone: true,
    beforeCode: (userId, caller) => chatUserOperations.optIn({ params: { userId }, caller }),
})
