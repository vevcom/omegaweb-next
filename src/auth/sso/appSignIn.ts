import '@ow-server-only'
import { siteDeclarations } from '@/lib/sites/siteDeclaration'
import { oidcClientOf } from '@/services/auth/oidc/clients'
import { fromWire } from '@/services/auth/oidc/wire'

/** A sign in that ends in a site's app. */
export type AppSignIn = {
    /** The app's name on the phone. */
    appName: string,
    /** What the visitor consents to: this app, and the one request its PKCE challenge names. */
    consent: string,
}

/** The app that the query of the authorize endpoint asks a code for, or null when it is for a browser. */
export function appSignInOf(query: URLSearchParams): AppSignIn | null {
    const asked = fromWire(name => query.get(name), ['clientId', 'redirectUri', 'codeChallenge'])
    const client = oidcClientOf(asked.clientId ?? '')
    if (!client?.appRedirectUri || asked.redirectUri !== client.appRedirectUri) return null
    return {
        appName: siteDeclarations[client.site.name].shortName,
        consent: `${client.id} ${asked.codeChallenge ?? ''}`,
    }
}
