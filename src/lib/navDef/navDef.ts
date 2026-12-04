import '@ow-server-only'
import { prisma } from '@/prisma-pn-client-instance'
import { ruleOfRequest } from '@/auth/authorizer/capabilities'
import { AuthResult } from '@/auth/authorizer/AuthResult'
import { isAppPath } from '@/lib/sites/href'
import type { AnyCapabilityRequest, CapabilityRequestOf } from '@/auth/authorizer/capabilities'
import type { Authorizer, UserRequiredOutOpt } from '@/auth/authorizer/Authorizer'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { Awaitable } from '@/lib/awaitable'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { AppHref, ExternalHref } from '@/lib/sites/href'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'

export type NavAuthorizer = Authorizer<UserRequiredOutOpt, object | undefined>

/**
 * What an item builds its capabilities and authorizers with: the database, for a rule that needs data
 * from it, such as the owner matrices of every mailing list, and the session, for a rule that is told
 * who calls, such as `Require.callerId()`. An item supplies a rule its data the way the operation of
 * the page and its caller do.
 */
export type NavAuthorizerContext = {
    prisma: PrismaPossibleTransaction<false>,
    session: SessionMaybeUser,
}

export type NavItem = {
    /** What the code calls the item: `href` and `authorize` take it. */
    key: string,
    name: string,
    href: AppHref | ExternalHref,
    icon: IconDefinition,
    /**
     * The capabilities of the page the item points at, each as a `can…` key of `serverPage` takes
     * it, `{ capability, authorizerData }`, and the compiler holds each to its own capability's rule.
     * Passing **any** of their rules, or of `authorizers`, is enough to be shown it, so a link is
     * never offered to a page that would turn the viewer away. A page that needs several is given
     * them as one member, `{ allOf: [...] }`, which passes when all of them do. Filtering rules are
     * welcome: only whether they pass is looked at, not the filter they hand back. Data a rule needs
     * is read through the context, as the page's operation would. An item with no rule at all is
     * nobody's, unless it leads outside the app, which nothing here decides: it is shown to everyone
     * of its audience.
     */
    needsCapabilities?: (context: NavAuthorizerContext) => Awaitable<readonly NavRequest[]>,
    /**
     * @deprecated The rules of the page of a service not in the contract form, read as
     * `needsCapabilities` is; it goes when the services are moved.
     */
    authorizers?: (context: NavAuthorizerContext) => Awaitable<NavAuthorizer[]>,
    /**
     * Who the entry is worded for, not who may open it: some pages are offered under one name to
     * visitors and another to members. Left out, the entry is for everyone the authorizers let in.
     */
    audience?: 'loggedIn' | 'loggedOut',
}

/** One capability request, or several that must all pass. */
export type NavRequest =
    | AnyCapabilityRequest
    | { allOf: readonly [AnyCapabilityRequest, ...AnyCapabilityRequest[]], capability?: never }

/** What of an item the nav components render, so the authorizers stay on the server. */
export type NavLink<Item extends NavItem = NavItem> = {
    key: Item['key'],
    name: string,
    href: Item['href'],
    icon: IconDefinition,
}

/** A link of a nav whose items are all pages of the app. */
export type AppNavLink = NavLink<NavItem & { href: AppHref }>

/**
 * The items of a nav, each with the requests of `needsCapabilities` held to their own capabilities.
 * A list of requests of any rule, which is what another nav gives of its items, was held so where
 * those items were made.
 */
export type CheckedNavItems<Items, Item extends Partial<NavItem> = NavItem> = {
    [Index in keyof Items]: Items[Index] extends {
        needsCapabilities: (context: NavAuthorizerContext) => Awaitable<readonly (infer Request)[]>,
    }
        ? Omit<Item, 'needsCapabilities'> & {
            needsCapabilities: (context: NavAuthorizerContext) => Awaitable<readonly CheckedNavRequest<Request>[]>,
        }
        : Item
}

type CheckedNavRequest<Request> = AnyCapabilityRequest extends Request
    ? NavRequest
    : Request extends { allOf: readonly (infer Inner)[] }
        ? { allOf: readonly [CapabilityRequestOf<Inner>, ...CapabilityRequestOf<Inner>[]], capability?: never }
        : CapabilityRequestOf<Request>

/**
 * A nav from its items, in the order they are shown. It remembers each item's href type by its key,
 * so `href` of a page of the app is an AppHref even when another item of the nav is external.
 */
export function defineNavDef<const Items extends readonly NavItem[]>(items: Items & CheckedNavItems<Items>) {
    return navDefOf<Items[number]>(items)
}

export type NavDef<Item extends NavItem> = ReturnType<typeof navDefOf<Item>>

function navDefOf<Item extends NavItem>(items: readonly Item[]) {
    type Key = Item['key']

    async function authorizers(session: SessionMaybeUser, { except }: { except?: Key } = {}): Promise<NavAuthorizer[]> {
        const ofItems = await Promise.all(items
            .filter(item => item.key !== except)
            .map(async item => item.authorizers?.({ prisma, session }) ?? []))
        return ofItems.flat()
    }

    async function needsCapabilities(
        session: SessionMaybeUser,
        { except }: { except?: Key } = {},
    ): Promise<NavRequest[]> {
        const ofItems = await Promise.all(items
            .filter(item => item.key !== except)
            .map(async item => item.needsCapabilities?.({ prisma, session }) ?? []))
        return ofItems.flat()
    }

    async function rulesOf(item: Item, session: SessionMaybeUser): Promise<NavAuthorizer[]> {
        const [itemAuthorizers, requests] = await Promise.all([
            item.authorizers?.({ prisma, session }) ?? [],
            item.needsCapabilities?.({ prisma, session }) ?? [],
        ])
        return [...itemAuthorizers, ...requests.map(ruleOfNavRequest)]
    }

    async function opens(item: Item, session: SessionMaybeUser): Promise<boolean> {
        const rules = await rulesOf(item, session)
        if (rules.length === 0) return !isAppPath(item.href)
        return rules.some(rule => rule.auth(session).authorized)
    }

    function itemOf<ItemKey extends Key>(key: ItemKey): Extract<Item, { key: ItemKey }> {
        const item = items.find((candidate): candidate is Extract<Item, { key: ItemKey }> => candidate.key === key)
        if (!item) throw new Error(`The nav has no item '${key}'.`)
        return item
    }

    return {
        items,

        /** The items the session may open and is the audience of, in order. */
        async visible(session: SessionMaybeUser): Promise<NavLink<Item>[]> {
            // A company user is signed in too, so they are not worded to as a visitor.
            const loggedIn = session.user !== null || Boolean(session.companyUser)
            const ofAudience = items
                .filter(item => item.audience === undefined || (item.audience === 'loggedIn') === loggedIn)
            const opened = await Promise.all(ofAudience.map(item => opens(item, session)))
            return ofAudience
                .filter((item, index) => opened[index])
                .map(({ key, name, href, icon }) => ({ key, name, href, icon }))
        },

        /**
         * Every capability and every authorizer in the nav, as an item takes them, for an item of
         * another nav that leads here. Passing any of them is what it takes to have an item to open
         * at all.
         */
        needsCapabilities,
        authorizers,

        href<ItemKey extends Key>(key: ItemKey): Extract<Item, { key: ItemKey }>['href'] {
            return itemOf(key).href
        },

        /**
         * Guards the page of an item with the capabilities and authorizers it declares, on the same
         * terms as the nav: passing any one of them is enough to open it. Taking them from one place
         * is what keeps the nav from offering a page that then turns you away, and what stops a page
         * being left open when its item is tightened.
         *
         * @throws A service error when the session passes none of them.
         */
        async authorize(key: Key, session: SessionMaybeUser): Promise<void> {
            requireAny(await rulesOf(itemOf(key), session), session)
        },

        /** Guards a page that anyone with any item of the nav to open may see. */
        async authorizeAny(session: SessionMaybeUser): Promise<void> {
            const ofItems = await Promise.all(items.map(item => rulesOf(item, session)))
            requireAny(ofItems.flat(), session)
        },
    }
}

function ruleOfNavRequest(request: NavRequest): NavAuthorizer {
    if (!('allOf' in request)) return ruleOfRequest(request)
    const rules = request.allOf.map(ruleOfRequest)
    return {
        auth: session => {
            const results = rules.map(rule => rule.auth(session))
            return results.find(result => !result.authorized) ?? results[0]
        },
    }
}

function requireAny(rules: NavAuthorizer[], session: SessionMaybeUser) {
    if (rules.some(rule => rule.auth(session).authorized)) return
    // Any one of them would have done, so the first is as good as another to be turned away by.
    // An item with no rule at all is nobody's to open.
    const refusal = rules.at(0)?.auth(session) ?? new AuthResult(session, false, undefined)
    refusal.requireAuthorized()
}
