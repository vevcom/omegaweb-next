import { Session } from '@/auth/session/Session'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { activeMembersOf } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession, SessionUser } from '@/auth/session/Session'
import type { EventAccess } from '@/services/events/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

let mockSession: { loading: true } | { loading: false, session: AnySession } = { loading: true }

// The session is read from a provider a page has, so it is given by a mock, and the component is imported after it.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
const loading = Promise.all([
    import('@/components/Event/EventAccessOverview'),
    import('@/hooks/capabilities/useAllowed'),
])
let EventAccessOfSessions: Awaited<typeof loading>[0]['EventAccessOfSessions']
let allowedFor: Awaited<typeof loading>[1]['allowedFor']

beforeAll(async () => {
    const [overview, useAllowed] = await loading
    EventAccessOfSessions = overview.EventAccessOfSessions
    allowedFor = useAllowed.allowedFor
})

const ARRKOM = 1
const MEMBERS = 2
const inGroup = (groupId: number): VisibilityMatrix => ({ requirements: [{ conditions: [activeMembersOf(groupId)] }] })

const forAll: EventAccess = {
    published: true,
    canBeViewedBy: 'ALL',
    adminVisibility: inGroup(ARRKOM),
    creatorId: 7,
    quotaVisibilities: [inGroup(MEMBERS)],
    companyId: null,
}
const forThoseWhoRegister: EventAccess = { ...forAll, canBeViewedBy: 'CAN_REGISTER' }
const draft: EventAccess = { ...forAll, published: false }
const ownDraft: EventAccess = { ...draft, adminVisibility: { requirements: [{ conditions: [] }] }, creatorId: 3 }

const user: SessionUser['user'] = {
    id: 3,
    username: 'ola',
    firstname: 'Ola',
    lastname: 'Nordmann',
    email: 'ola@omega.ntnu.no',
    flairs: [],
    sex: null,
    relationshipStatus: 'NOT_SPECIFIED',
    relationshipStatusText: '',
    theme: 'LIGHT',
    language: 'nb',
    mobile: null,
    emailVerified: null,
    acceptedTerms: null,
    allergies: null,
    studentCard: null,
    imageConsent: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
}
const visitor = Session.empty()
const member = Session.fromJsObject({
    user,
    permissions: [],
    memberships: [{ groupId: MEMBERS, active: true, order: 105, admin: false }],
})
const administrator = Session.fromJsObject({ user, permissions: ['EVENT_ADMIN'], memberships: [] })

const companyUser = Session.fromJsObject({
    user: null,
    companyUser: { id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', company: { id: 1, name: 'C' }, admin: false },
    permissions: [],
    memberships: [],
})

/** Whether one sees the event, may register to it and administrates it, as the row of `who` has it. */
function answersOf(who: string, access: EventAccess) {
    const row = renderToStaticMarkup(<EventAccessOfSessions access={access} />)
        .split('<tr').find(markup => markup.includes(`>${who}</th>`)) ?? ''
    return Array.from(row.matchAll(/<td[^>]*>([^<]*)</g), ([, answer]) => answer).join(', ')
}

const events = [forAll, forThoseWhoRegister, draft, ownDraft]

describe('what the setup of an event gives', () => {
    test('a visitor, who is sent to the login for registering to an event they see', () => {
        mockSession = { loading: false, session: administrator }
        expect(events.map(access => answersOf('Ikke innlogget', access)))
            .toEqual(['Ja, Må logge inn, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei'])
    })

    test.each<[string, AnySession, string[]]>([
        ['a visitor', visitor, ['Ja, Må logge inn, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei']],
        ['a member', member, ['Ja, Ja, Nei', 'Ja, Ja, Nei', 'Nei, Nei, Nei', 'Ja, Ja, Ja']],
        ['an administrator', administrator, ['Ja, Nei, Ja', 'Ja, Nei, Ja', 'Ja, Nei, Ja', 'Ja, Nei, Ja']],
        ['a company user', companyUser, ['Ja, Nei, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei', 'Nei, Nei, Nei']],
    ])('%s, as the one editing it', (_, session, answers) => {
        mockSession = { loading: false, session }
        expect(events.map(access => answersOf('Deg', access))).toEqual(answers)
    })

    test('no one while the session loads', () => {
        mockSession = { loading: true }
        expect(events.map(access => answersOf('Deg', access))).toEqual(Array(4).fill('Nei, Nei, Nei'))
    })
})

describe('allowedFor', () => {
    test.each<[string, AnySession]>([
        ['a visitor', visitor],
        ['a member', member],
        ['an administrator', administrator],
        ['a company user', companyUser],
    ])('gives %s what runCapabilities gives a page, also where the data is not there', (_, session) => {
        const given = events.map(access => {
            const registration = { ...access, userId: 3, variantQuotaVisibilities: access.quotaVisibilities }
            return [allowedFor(session, {
                see: ClientCapabilities.bind(ClientCapabilities.under(eventClientCapabilities, 'read'), {
                    authorizerData: access,
                }),
                register: ClientCapabilities.bind(
                    ClientCapabilities.under(eventRegistrationClientCapabilities, 'create'),
                    { authorizerData: registration },
                ),
                registerNoOne: null,
            }), runCapabilities(session, {
                see: { capability: eventCapabilities.read, authorizerData: access },
                register: { capability: eventRegistrationCapabilities.create, authorizerData: registration },
                registerNoOne: { capability: eventRegistrationCapabilities.create, authorizerData: null },
            })]
        })
        given.forEach(([allowed, onAPage]) => expect(allowed).toEqual(onAPage))
        expect(given.map(([allowed]) => allowed.registerNoOne.authorized)).toEqual(Array(4).fill(false))
    })
})
