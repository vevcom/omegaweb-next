import type { OIDC_SCOPES, oidcWireNames } from './constants'

export type OidcScope = typeof OIDC_SCOPES[number]

export type OidcWireField = keyof typeof oidcWireNames
