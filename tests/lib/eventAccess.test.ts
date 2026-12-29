import {
    administeredEvents,
    canSeeEvent,
    creatorHoldsDraft,
    visibilitiesShowingEvent,
    visibleEvents,
    withNothingPicked,
} from '@/services/events/auth'
// eslint-disable-next-line no-restricted-imports -- A test of the authorizer itself, which nothing else hands out.
import { eventRegistrationContract } from '@/services/events/registration/contract'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { Session } from '@/auth/session/Session'
import { checkVisibility } from '@/auth/visibility/checkVisibility'
import { activeMembersOf, testSession } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import type { AnySession, SessionUser } from '@/auth/session/Session'
import type { EventAccess } from '@/services/events/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

const inGroup = (groupId: number): VisibilityMatrix => ({ requirements: [{ conditions: [activeMembersOf(groupId)] }] })
const everyone: VisibilityMatrix = { requirements: [] }
const ARRKOM = 1
const MEMBERS = 2

const event = (changes: Partial<EventAccess>): EventAccess => ({
    published: true,
    canBeViewedBy: 'ALL',
    adminVisibility: inGroup(ARRKOM),
    creatorId: 7,
    quotaVisibilities: [everyone],
    companyId: null,
    ...changes,
})
const memberOf = (...groupIds: number[]) => Session.fromJsObject({
    user: { id: 3 } as SessionUser['user'],
    permissions: [],
    memberships: groupIds.map(groupId => ({ groupId, active: true, order: 105, admin: false })),
})
const registerSelf = (access: EventAccess, session: ReturnType<typeof memberOf>) => eventRegistrationContract.create
    .authorizer.data({ ...access, userId: 3, variantQuotaVisibilities: access.quotaVisibilities }).auth(session)

describe('visibilitiesShowingEvent', () => {
    test('a published event for all is shown to everyone', () => {
        expect(visibilitiesShowingEvent(event({}))).toEqual([everyone])
    })

    test('one only for those who can register is shown by its quotas and its administrators', () => {
        const access = event({ canBeViewedBy: 'CAN_REGISTER', quotaVisibilities: [inGroup(MEMBERS)] })
        expect(visibilitiesShowingEvent(access)).toEqual([inGroup(ARRKOM), inGroup(MEMBERS)])
    })

    test('a draft is shown by its administrators alone', () => {
        expect(visibilitiesShowingEvent(event({ published: false }))).toEqual([inGroup(ARRKOM)])
    })

    test.each([
        event({}),
        event({ canBeViewedBy: 'CAN_REGISTER', quotaVisibilities: [inGroup(MEMBERS)] }),
        event({ published: false }),
    ])('says the same as the authorizer for seeing the event', access => {
        const passesOne = (session: ReturnType<typeof memberOf>) => visibilitiesShowingEvent(access).some(
            visibility => checkVisibility(session.memberships, visibility)
        )
        const sessions = [memberOf(), memberOf(ARRKOM), memberOf(MEMBERS)]
        sessions.forEach(session => {
            expect(canSeeEvent.data(access).auth(session).authorized).toBe(passesOne(session))
        })
    })
})

describe('the users of the event\'s company', () => {
    const companyUserOf = (companyId: number) => Session.fromJsObject({
        user: null,
        companyUser: {
            id: 4,
            email: 'kari@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id: companyId, name: 'Bedrift AS' },
        },
        permissions: [],
        memberships: [],
    })

    test('see it, also as a draft, and do nothing else with it', () => {
        const draft = event({ published: false, canBeViewedBy: 'CAN_REGISTER', companyId: 5 })
        const { saveSetup } = runCapabilities(companyUserOf(5), {
            saveSetup: {
                capability: eventCapabilities.saveSetup,
                authorizerData: withNothingPicked(draft),
            },
        })
        expect(canSeeEvent.data(draft).auth(companyUserOf(5)).authorized).toBe(true)
        expect(saveSetup.authorized).toBe(false)
        expect(registerSelf({ ...draft, published: true }, companyUserOf(5)).authorized).toBe(false)
    })

    test('are not those of another company, and an event without one has none', () => {
        const draft = event({ published: false, companyId: 5 })
        expect(canSeeEvent.data(draft).auth(companyUserOf(6)).authorized).toBe(false)
        expect(canSeeEvent.data({ ...draft, companyId: null }).auth(companyUserOf(5)).authorized).toBe(false)
    })
})

describe('who the lists of events are narrowed to', () => {
    const handed = (session: AnySession) => ({
        ...visibleEvents.auth(session).prismaWhereFilter,
        ...administeredEvents.auth(session).prismaWhereFilter,
    })
    const visitor = { memberships: [], userId: null, companyId: null }

    test('is said for every session, also one of no one', () => {
        expect(handed(Session.empty())).toEqual({ seenBy: visitor, administeredBy: visitor })
        const creating = testSession({ permissions: ['EVENT_CREATE'] })
        expect(handed(creating)).toEqual({ seenBy: visitor, administeredBy: visitor })
        const member = memberOf(MEMBERS)
        const viewer = { memberships: member.memberships, userId: 3, companyId: null }
        expect(handed(member)).toEqual({ seenBy: viewer, administeredBy: viewer })
    })

    test('is no one in particular for EVENT_ADMIN alone, which is said too', () => {
        expect(handed(testSession({ permissions: ['EVENT_ADMIN'] }))).toEqual({ seenBy: null, administeredBy: null })
    })
})

describe('creatorHoldsDraft', () => {
    const noAdministrators: VisibilityMatrix = { requirements: [{ conditions: [] }] }

    test('a draft no one administrates is its creator\'s, who then sees it', () => {
        const draft = event({ published: false, adminVisibility: noAdministrators, creatorId: 3 })
        expect(creatorHoldsDraft(draft)).toBe(true)
        expect(canSeeEvent.data(draft).auth(memberOf()).authorized).toBe(true)
    })

    test('a draft with administrators, or a published event, is not', () => {
        expect(creatorHoldsDraft(event({ published: false }))).toBe(false)
        expect(creatorHoldsDraft(event({ adminVisibility: noAdministrators }))).toBe(false)
    })
})

describe('registering yourself', () => {
    test('sends a visitor who is not logged in to the login', () => {
        const { register } = runCapabilities(Session.empty(), {
            register: { capability: eventRegistrationCapabilities.create, authorizerData: null },
        })
        expect(register.authorized).toBe(false)
        expect(register.status).toBe('UNAUTHENTICATED')
        expect(registerSelf(event({}), Session.empty()).status).toBe('UNAUTHENTICATED')
    })

    test('takes whoever passes a quota of a published event', () => {
        const access = event({ quotaVisibilities: [inGroup(MEMBERS)] })
        expect(registerSelf(access, memberOf(MEMBERS)).authorized).toBe(true)
        expect(registerSelf(access, memberOf()).authorized).toBe(false)
    })

    test('takes no one but its administrators for a draft', () => {
        const draft = event({ published: false })
        expect(registerSelf(draft, memberOf()).authorized).toBe(false)
        expect(registerSelf(draft, memberOf(ARRKOM)).authorized).toBe(true)
    })
})
