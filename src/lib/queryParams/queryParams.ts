import {
    BooleanQueryParam,
    EnumQueryParam,
    LocalPathQueryParam,
    NumberQueryParam,
    StringArrayQueryParam,
    StringQueryParam,
} from './queryParam'
import type { QueryParam } from './queryParam'
export const QueryParams = {
    eventTags: new StringArrayQueryParam('event-tags'),
    eventKinds: new StringArrayQueryParam('event-kinds'),
    onlyActive: new BooleanQueryParam('only-active'),
    onlyAdministratedCollections: new BooleanQueryParam('only-administrated-collections'),
    archived: new BooleanQueryParam('archived'),
    onlyOwned: new BooleanQueryParam('only-owned'),
    userId: new NumberQueryParam('user-id'),
    companyName: new StringQueryParam('company-name'),
    search: new StringQueryParam('search'),
    token: new StringQueryParam('token'),
    callbackUrl: new LocalPathQueryParam('callbackUrl'),
    destination: new LocalPathQueryParam('destination'),
    /** Named by NextAuth, which sends a failed sign-in back with it. */
    signInError: new StringQueryParam('error'),
    frontpageVersion: new EnumQueryParam('frontpage-version', ['logged-out', 'logged-in']),
} as const satisfies Record<string, QueryParam<string | string[] | number | number[] | boolean>>

export type QueryParamNames = typeof QueryParams[keyof typeof QueryParams]['name']
