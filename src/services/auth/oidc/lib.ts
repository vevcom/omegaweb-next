import { OIDC_SCOPES, oidcWireNames } from './constants'
import type { OidcScope, OidcWireField } from './types'

export const oidcLib = {
    isScope,
    fromWire,
    toWire,
} as const

function isScope(scope: string): scope is OidcScope {
    return OIDC_SCOPES.some(name => name === scope)
}

/** The fields named, read by their wire names: null for one that is not there, which the schemas refuse by name. */
function fromWire<Field extends OidcWireField>(
    get: (wireName: string) => string | null,
    fields: readonly Field[],
): Record<Field, string | null> {
    return Object.fromEntries(fields.map(field => [field, get(oidcWireNames[field])])) as Record<Field, string | null>
}

/** The fields given, by their wire names, as a query string takes them. */
function toWire(fields: Partial<Record<OidcWireField, string>>): Record<string, string> {
    return Object.fromEntries(
        Object.entries(fields).map(([field, value]) => [oidcWireNames[field as OidcWireField], value]),
    )
}
