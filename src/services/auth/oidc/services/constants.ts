import type { OidcScope } from '@/services/auth/oidc/scopeNames'

/** The scopes a dynamic service may be given. One that is not here is given to none, also where a row holds it. */
export const scopesAvailableForDynamicServices = ['openid', 'profile', 'email', 'roles'] as const satisfies OidcScope[]

/** The form of a dynamic service's client id. It stands unchanged in a url and in a Basic header. */
export const OIDC_CLIENT_ID = /^[A-Za-z0-9._-]{1,100}$/

export const OIDC_CALLBACK_ADDRESSES_MAX = 20
export const OIDC_CALLBACK_ADDRESS_MAX_LENGTH = 1000
