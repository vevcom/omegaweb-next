import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { createActionError } from '@/services/actionError'
import { omegaMailServerPages } from '@/app/(omegaweb)/admin/mail/config'
import { hrefOfLink } from '@/lib/routes/link'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { chatSpaceAuthorizerData } from '@/components/Chat/SpaceAdmin/chatSpaceAuthorizerData'
import { groupMembersAuthorizerData } from '@/components/Group/groupMembersAuthorizerData'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { Link } from '@/lib/routes/link'
import type * as ArticleCategoryActions from '@/capabilities/articleCategories/actions'
import type * as LedgerAccountActions from '@/capabilities/ledger/accounts/actions'
import type * as ManualChatActions from '@/capabilities/manualChat/actions'
import type * as MailActions from '@/capabilities/mail/actions'
import type * as CommitteeActions from '@/capabilities/groups/committees/actions'
import type * as ManualGroupActions from '@/capabilities/groups/manualGroups/actions'
import type * as StudyProgrammeActions from '@/capabilities/groups/studyProgrammes/actions'
import type * as PricePeriodActions from '@/capabilities/cabin/pricePeriod/actions'
import type * as ReleasePeriodActions from '@/capabilities/cabin/releasePeriod/actions'
import type * as RevueGroupActions from '@/capabilities/revue/groups/actions'
import type * as StripeCustomerActions from '@/capabilities/stripeCustomers/actions'

type Answer = { success: true, data: undefined } | ReturnType<typeof createActionError>

const mockSession: AnySession = testSession({
    permissions: [
        'LEDGER_USE', 'LEDGER_ADMIN', 'ARTICLE_CATEGORY_ADMIN', 'MAILSERVER_ADMIN', 'MANUAL_GROUP_ADMIN', 'CABIN_ADMIN',
        'MANUAL_CHAT_SPACE_ADMIN', 'REVUE_ADMIN', 'STUDY_PROGRAMME_ADMIN',
    ],
    memberships: [{ groupId: 1, order: 105, active: true, admin: true }],
})
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')
const mockPush = jest.fn<(to: Link) => void>()
const mockRefresh = jest.fn()
const mockSend = jest.fn<(...sent: unknown[]) => Promise<Answer>>()

// What a page's providers and the server give is given by mocks. What renders is imported after them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: mockPush }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/hooks/useOnNavigation', () => ({ __esModule: true, default: () => undefined }))
jest.mock('../../src/hooks/useScroll', () => ({ __esModule: true, default: () => undefined }))
jest.mock('../../src/hooks/useViewPort', () => ({ __esModule: true, default: () => undefined }))
jest.mock('../../src/app/_components/ScrollIndicator/ScrollArea', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
jest.mock('../../src/app/(omegaweb)/articles/[category]/EditCategory', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_capabilities/ledger/accounts/actions', () => ({
    ...jest.requireActual<typeof LedgerAccountActions>('../../src/app/_capabilities/ledger/accounts/actions'),
    updateLedgerAccountAsAdminAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/stripeCustomers/actions', () => ({
    ...jest.requireActual<typeof StripeCustomerActions>('../../src/app/_capabilities/stripeCustomers/actions'),
    deleteSavedPaymentMethodAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/articleCategories/actions', () => ({
    ...jest.requireActual<typeof ArticleCategoryActions>('../../src/app/_capabilities/articleCategories/actions'),
    removeArticleFromCategoryAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/mail/actions', () => ({
    ...jest.requireActual<typeof MailActions>('../../src/app/_capabilities/mail/actions'),
    destroyMailingListExternalRelationAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/groups/manualGroups/actions', () => ({
    ...jest.requireActual<typeof ManualGroupActions>('../../src/app/_capabilities/groups/manualGroups/actions'),
    destroyManualGroupAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/groups/committees/actions', () => ({
    ...jest.requireActual<typeof CommitteeActions>('../../src/app/_capabilities/groups/committees/actions'),
    removeCommitteeMembersAction: (...sent: unknown[]) => mockSend('remove', ...sent),
    destroyCommitteeMembershipAction: (...sent: unknown[]) => mockSend('destroy', ...sent),
}))
jest.mock('../../src/app/_capabilities/cabin/releasePeriod/actions', () => ({
    ...jest.requireActual<typeof ReleasePeriodActions>('../../src/app/_capabilities/cabin/releasePeriod/actions'),
    destroyReleasePeriodAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/cabin/pricePeriod/actions', () => ({
    ...jest.requireActual<typeof PricePeriodActions>('../../src/app/_capabilities/cabin/pricePeriod/actions'),
    destroyPricePeriodAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/manualChat/actions', () => ({
    ...jest.requireActual<typeof ManualChatActions>('../../src/app/_capabilities/manualChat/actions'),
    destroyManualChatSpaceRoomAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/revue/groups/actions', () => ({
    ...jest.requireActual<typeof RevueGroupActions>('../../src/app/_capabilities/revue/groups/actions'),
    removeRevueGroupFromRevueAction: (...sent: unknown[]) => mockSend(...sent),
}))
jest.mock('../../src/app/_capabilities/groups/studyProgrammes/actions', () => ({
    ...jest.requireActual<typeof StudyProgrammeActions>('../../src/app/_capabilities/groups/studyProgrammes/actions'),
    removeStudyProgrammeMembersAction: (...sent: unknown[]) => mockSend(...sent),
}))
const loading = Promise.all([
    import('@/contexts/PopUp'),
    import('@/components/Ledger/Accounts/LedgerAccountGroupList'),
    import('@/components/Ledger/Accounts/PaymentMethodList'),
    import('@/app/(omegaweb)/articles/[category]/SideBar'),
    import('@/pageKits/mailServer/components/MailFlow'),
    import('@/app/(omegaweb)/admin/manual-groups/DestroyManualGroup'),
    import('@/app/(omegaweb)/admin/cabin-periods/PageStateWrapper'),
    import('@/components/Group/ManageGroupMembers'),
    import('@/capabilities/groups/committees/clientCapabilities'),
    import('@/components/Chat/SpaceAdmin/SpaceRooms'),
    import('@/capabilities/manualChat/clientCapabilities'),
    import('@/app/(revue)/revue/(static-theme)/admin/revues/[year]/RevueGroupsInRevueForms'),
    import('@/app/(omegaweb)/users/[username]/(user-pages)/settings/ManageUserStudyProgrammes'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
    jest.clearAllMocks()
})

const buttons = [
    {
        of: 'a group with a ledger account',
        list: groupsOfAccount,
        name: 'Fjern Vevkom fra kontoen',
        question: 'Er du sikker på at du vil fjerne Vevkom fra kontoen? '
            + 'Medlemmene mister tilgangen gruppen gir dem til kontoen.',
        sent: [{ params: { ledgerAccountId: 1 } }, { data: { removeGroupIds: [3] } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a saved card',
        list: savedCards,
        name: 'Slett kortet MASTERCARD 4444',
        question: 'Er du sikker på at du vil slette kortet MASTERCARD 4444? '
            + 'Det må legges inn på nytt for å lagres igjen.',
        sent: [{ params: { userId: 1, paymentMethodId: 'other' } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'an article in a category',
        list: articlesOfCategory,
        name: 'Slett artikkelen Båten',
        question: 'Er du sikker på at du vil slette artikkelen «Båten»? Dette kan ikke angres.',
        sent: [{ implementationParams: { articleCategoryId: 5 } }, { params: { articleId: 8 } }],
        afterwards: { pushes: ['/articles/Guider'], refreshes: 1 },
    },
    {
        of: 'an address on a mailing list',
        list: addressesOfList,
        name: 'Fjern koblingen til ola@example.com',
        question: 'Er du sikker på at du vil fjerne koblingen til ola@example.com? E-post sendes ikke lenger den veien.',
        sent: [{ data: { mailingListId: 1, mailAddressExternalId: 3 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a manual group',
        list: manualGroups,
        name: 'Slett gruppen Koret',
        question: 'Er du sikker på at du vil slette gruppen Koret? Alle medlemskap forsvinner med den.',
        sent: [{ params: { id: 2 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a release of the cabin',
        list: cabinPeriods,
        name: 'Slett slippet 01.03.2101',
        question: 'Er du sikker på at du vil slette dette slippet?',
        sent: [{ params: { id: 2 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a price period of the cabin',
        list: cabinPeriods,
        name: 'Slett prisperioden fra 01.05.2101',
        question: 'Er du sikker på at du vil slette denne prisperioden? Dette sletter alle priser knyttet til perioden.',
        sent: [{ params: { id: 4 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a member who is to stand as inactive',
        list: membersOfCommittee,
        name: 'Fjern Mona fra gruppen, medlemskapet blir stående som inaktivt',
        question: 'Fjerne Mona fra gruppen i orden 105? Medlemskapet blir satt inaktivt.',
        sent: ['remove', { params: { groupId: 1, order: 105 } }, { data: { userIds: [12] } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a membership',
        list: membersOfCommittee,
        name: 'Slett medlemskapet til Mona for godt',
        question: 'Slette medlemskapet til Mona i orden 105 for godt?',
        sent: ['destroy', { params: { groupId: 1, order: 105 } }, { data: { userId: 12 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a room of a chat space',
        list: roomsOfSpace,
        name: 'Slett rommet kaffe',
        question: 'Slette rommet kaffe? Alle blir tatt ut av det, og meldingene blir borte.',
        sent: [{ params: { spaceId: 1, roomId: 4 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a group in a revue',
        list: groupsOfRevue,
        name: 'Ta Band ut av revyen',
        question: 'Ta Band ut av revyen? Gruppen og medlemmene dens blir som de er.',
        sent: [{ params: { revueId: 1, revueGroupId: 3 } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
    {
        of: 'a study programme of an earlier order',
        list: programmesOfUser,
        name: 'Fjern brukeren fra Elsys, medlemskapet blir stående som inaktivt',
        question: 'Fjerne brukeren fra Elsys? Medlemskapet blir satt inaktivt, og Feide legger det ikke til igjen.',
        sent: [{ params: { groupId: 6, order: 103 } }, { data: { userIds: [1] } }],
        afterwards: { pushes: [], refreshes: 1 },
    },
]

describe.each(buttons)('the icon button of $of', ({ list, name, question, sent, afterwards }) => {
    test('sends nothing until its question is answered with yes, and then what it stands at', async () => {
        const answer = answeredLater()
        await show(list)

        await page.press(name)
        expect(page.text()).toContain(question)
        expect(mockSend).not.toHaveBeenCalled()
        await page.press('Nei')
        expect(page.text()).not.toContain(question)
        expect(mockSend).not.toHaveBeenCalled()

        await page.press(name)
        expect(propsOf(page.labelled('BUTTON', name))['aria-disabled']).toBe(false)
        await page.press('Ja')
        expect(mockSend.mock.calls).toEqual([sent])
        expect(propsOf(page.labelled('BUTTON', name))['aria-disabled']).toBe(true)
        expect(page.text()).toContain(question)

        await answer({ success: true, data: undefined })
        await act(() => jest.advanceTimersByTimeAsync(2000))
        expect(page.text()).not.toContain(question)
        expect({
            pushes: mockPush.mock.calls.map(([to]) => hrefOfLink(to)),
            refreshes: mockRefresh.mock.calls.length,
        }).toEqual(afterwards)
    })

    test('says beside itself why it was refused, and can be pressed again', async () => {
        const answer = answeredLater()
        await show(list)

        await page.press(name)
        await page.press('Ja')
        await answer(createActionError('BAD DATA', 'Kan ikke fjernes'))

        expect(alertsInFormOf(name)).toEqual(['Kan ikke fjernes'])
        expect(page.text().split('Kan ikke fjernes')).toHaveLength(2)
        expect(page.text()).not.toContain(question)
        expect(propsOf(page.labelled('BUTTON', name))['aria-disabled']).toBe(false)
        expect([mockPush.mock.calls, mockRefresh.mock.calls]).toEqual([[], []])
    })
})

async function show(list: () => Promise<ReactNode>) {
    const [{ default: PopUpProvider }] = await loading
    page = await mountedInFakeDocument(<PopUpProvider>{await list()}</PopUpProvider>)
}

/** Has the server wait with its answer until it is given one. */
function answeredLater() {
    const { promise, resolve } = Promise.withResolvers<Answer>()
    mockSend.mockReturnValue(promise)
    return (answer: Answer) => act(async () => {
        resolve(answer)
        await promise
    })
}

function alertsInFormOf(name: string) {
    const button = page.labelled('BUTTON', name)
    const form = page.all('FORM').find(candidate => below(candidate).includes(button))
    if (!form) throw new Error(`"${name}" is in no form.`)
    return below(form).filter(node => propsOf(node).role === 'alert').map(textOf).filter(text => text !== '')
}

async function groupsOfAccount() {
    const [, { default: LedgerAccountGroupList }] = await loading
    const group = { groupType: 'COMMITTEE', order: 105, pensioned: false, firstOrder: 100, members: 3 } as const
    return <LedgerAccountGroupList
        ledgerAccountId={1}
        ownership={{ userId: null, groupIds: [2, 3] }}
        groups={[{ ...group, id: 2, name: 'Arrkom' }, { ...group, id: 3, name: 'Vevkom' }]}
        canRemove
    />
}

async function savedCards() {
    const [, , { default: PaymentMethodList }] = await loading
    return <PaymentMethodList
        userId={1}
        paymentMethods={[
            { id: 'one', type: 'card', card: { brand: 'visa', last4: '4242', exp_month: 1, exp_year: 2030 } },
            { id: 'other', type: 'card', card: { brand: 'mastercard', last4: '4444', exp_month: 2, exp_year: 2031 } },
        ]}
    />
}

async function articlesOfCategory() {
    const [, , , { default: SideBar }] = await loading
    const noOne = { requirements: [] }
    const article = {
        coverImageId: 1,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        articleCategoryId: 5,
        articleCategoryName: 'Guider',
        special: null,
    }
    return <SideBar
        category={{
            id: 5,
            name: 'Guider',
            description: null,
            createdAt: new Date(0),
            updatedAt: new Date(0),
            visibilityRegularId: 1,
            visibilityAdminId: 2,
            visibility: { regularLevel: noOne, adminLevel: noOne },
            articles: [{ ...article, id: 7, name: 'Hytta' }, { ...article, id: 8, name: 'Båten' }],
        }}
    >
        {null}
    </SideBar>
}

async function addressesOfList() {
    const [, , , , { default: MailFlow }] = await loading
    const list = {
        id: 1,
        name: 'styret',
        description: '',
        createdAt: new Date(0),
        updatedAt: new Date(0),
        ownerVisibilityId: 1,
        owned: false,
    }
    const connected = { description: '', direct: true, via: [] }
    return <MailFlow
        pages={omegaMailServerPages}
        filter="mailingList"
        id={list.id}
        data={{
            alias: [],
            mailingList: [{ ...list, direct: false, via: [] }],
            group: [],
            user: [],
            mailaddressExternal: [
                { ...connected, id: 2, address: 'kari@example.com' },
                { ...connected, id: 3, address: 'ola@example.com' },
            ],
        }}
        owners={{ requirements: [] }}
    />
}

async function manualGroups() {
    const [, , , , , { default: DestroyManualGroup }] = await loading
    return <>
        <DestroyManualGroup id={1} name="Bandet" pensioned={false} />
        <DestroyManualGroup id={2} name="Koret" pensioned={false} />
    </>
}

async function cabinPeriods() {
    const [, , , , , , { default: PageStateWrapper }] = await loading
    const released = { releaseTime: new Date('2100-01-01T12:00'), releaseUntil: new Date('2100-06-01T12:00') }
    return <PageStateWrapper
        releasePeriods={[
            { id: 1, ...released },
            { id: 2, releaseTime: new Date('2101-03-01T12:00'), releaseUntil: new Date('2101-06-01T12:00') },
        ]}
        pricePeriods={[
            { id: 3, validFrom: new Date('2101-02-01T12:00') },
            { id: 4, validFrom: new Date('2101-05-01T12:00') },
        ]}
        currentReleasePeriod={{ id: 1, ...released }}
    />
}

async function membersOfCommittee() {
    const [, , , , , , , { ManageGroupMembers }, { committeeClientCapabilities }] = await loading
    return <ManageGroupMembers
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(committeeClientCapabilities, 'members'), {
            authorizerData: groupMembersAuthorizerData({ groupId: 1, pensioned: false }),
        })}
        groupId={1}
        groupOrder={105}
        orders={[{
            order: 105,
            members: [
                { userId: 11, name: 'Anne', title: 'Leder', admin: true, active: true },
                { userId: 12, name: 'Mona', title: 'Medlem', admin: false, active: true },
            ],
        }]}
    />
}

async function roomsOfSpace() {
    const [, , , , , , , , , { default: SpaceRooms }, { manualChatSpaceClientCapabilities }] = await loading
    const room = { isPrivate: false, onHomeserver: true, pickedMembers: [] }
    return <SpaceRooms
        capabilities={ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
            authorizerData: chatSpaceAuthorizerData({ adminUserIds: [] }),
        })}
        spaceId={1}
        rooms={[{ ...room, id: 3, name: 'prat' }, { ...room, id: 4, name: 'kaffe' }]}
        spaceMembers={[]}
    />
}

async function groupsOfRevue() {
    const [, , , , , , , , , , , { default: RevueGroupsInRevueForms }] = await loading
    const group = { type: 'REVUE_SUB_GROUP', order: 105 } as const
    return <RevueGroupsInRevueForms
        revueId={1}
        groupsInRevue={[{ ...group, id: 2, name: 'Dans' }, { ...group, id: 3, name: 'Band' }]}
        groupsNotInRevue={[]}
    />
}

async function programmesOfUser() {
    const [, , , , , , , , , , , , { default: ManageUserStudyProgrammes }] = await loading
    return <ManageUserStudyProgrammes
        userId={1}
        studyProgrammes={[
            { id: 1, groupId: 5, name: 'Kybernetikk', code: 'MTTK' },
            { id: 2, groupId: 6, name: 'Elsys', code: 'MTELSYS' },
        ]}
        memberships={[{ groupId: 5, order: 105 }, { groupId: 6, order: 103 }]}
    />
}
