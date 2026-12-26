import 'tests/app/siteRouter'
import { requestPath } from 'tests/app/requestHeaders'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { aliasOperations } from '@/services/mail/alias/operations'
import { mailingListOperations } from '@/services/mail/list/operations'
import { mailAddressExternalOperations } from '@/services/mail/mailAddressExternal/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { userPrivateSelection } from '@/services/users/constants'
import { activeMembersOf } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'

const notThere = 999999

type Options = { mailaliases?: { id: number }[], mailAddressExternal?: { id: number }[], mailingLists?: { id: number }[] }

const mockRequest: { session: AnySession } = { session: Session.empty() }
const mockOffers = ({ mailaliases, mailAddressExternal, mailingLists }: Options) => (
    <i>{JSON.stringify([mailaliases, mailAddressExternal, mailingLists].map(rows => rows?.map(row => row.id)))}</i>
)

// The session is the test's, and of the page only what its forms are offered is rendered. The page is imported
// after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/app/_pageKits/mailServer/components/MailFlow', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_pageKits/mailServer/components/MailServerTabs', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_pageKits/mailServer/components/EditMailingList', () => ({ __esModule: true, default: mockOffers }))
jest.mock('../../src/app/_pageKits/mailServer/components/EditMailAlias', () => ({ __esModule: true, default: mockOffers }))
const loading = import('@/app/(omegaweb)/admin/mail/[filter]/[id]/page')

async function pageOf(filter: string, id: number, session: AnySession) {
    mockRequest.session = session
    const { default: page } = await loading
    return page({ params: Promise.resolve({ filter, id: String(id) }), searchParams: Promise.resolve({}) })
}

/** The ids of the aliases, the external addresses and the lists the form of a node is offered. */
async function offered(filter: string, id: number, session: AnySession) {
    const rendered = await pageOf(filter, id, session)
    const markup = renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return /<i>(.*)<\/i>/.exec(markup)?.[1]
}

let ownList: number
let ownAlias: number
let external: number
let listOwner: AnySession
let aliasOwner: AnySession

beforeAll(async () => {
    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    const ownersNamed = async (name: string) => {
        const user = await prisma.user.create({
            data: {
                username: name,
                email: `${name}@test.test`,
                acceptedTerms: new Date(),
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        const { id } = await prisma.group.create({
            data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name, shortName: name } } },
        })
        return {
            ownerRequirements: [{ conditions: [activeMembersOf(id)] }],
            session: Session.fromJsObject({
                user, permissions: [], memberships: [{ groupId: id, order, active: true, admin: false }],
            }),
        }
    }
    const listOwners = await ownersNamed('node-page-list')
    const aliasOwners = await ownersNamed('node-page-alias')
    listOwner = listOwners.session
    aliasOwner = aliasOwners.session

    ownList = (await mailingListOperations.create.internalCall({
        data: { name: 'node-page', description: '', ownerRequirements: listOwners.ownerRequirements },
    })).id
    ownAlias = (await aliasOperations.create.internalCall({
        data: {
            localPart: 'node-page',
            domain: 'omega.ntnu.no',
            description: '',
            ownerRequirements: aliasOwners.ownerRequirements,
        },
    })).id
    external = (await mailAddressExternalOperations.create.internalCall({
        data: { address: 'node-page@example.com', description: '' },
    })).id
})

describe('the page of a node of the mail flow offers only what the session may list', () => {
    test('an owner of a list who owns no alias is offered the external addresses and no alias', async () => {
        await expect(offered('mailingList', ownList, listOwner)).resolves.toBe(`[[],[${external}],null]`)
    })

    test('an owner of an alias who owns no list is offered no list', async () => {
        await expect(offered('alias', ownAlias, aliasOwner)).resolves.toBe('[null,null,[]]')
    })
})

describe('the page of a node of the mail flow refuses one with no user before it says whether the node is there', () => {
    const toTheLogin = {
        digest: expect.stringContaining(`/api/sso/start?callbackUrl=${encodeURIComponent(requestPath)}`),
    }

    test('a visitor is sent to the login, also from a node that is not there', async () => {
        await expect(pageOf('mailingList', ownList, Session.empty())).rejects.toMatchObject(toTheLogin)
        await expect(pageOf('mailingList', notThere, Session.empty())).rejects.toMatchObject(toTheLogin)
    })

    test('so is a visitor whom the default permissions let read the external addresses', async () => {
        const visitor = Session.fromDefaultPermissions(['MAIL_LIST_CREATE'])
        await expect(pageOf('mailaddressExternal', external, visitor)).rejects.toMatchObject(toTheLogin)
        await expect(pageOf('mailaddressExternal', notThere, visitor)).rejects.toMatchObject(toTheLogin)
    })

    test('a company user is shown a refusal, not that the node is not there', async () => {
        const companyUser = Session.fromJsObject({
            user: null,
            companyUser: {
                id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', admin: false, company: { id: 1, name: 'C' },
            },
            permissions: [],
            memberships: [],
        })
        await expect(pageOf('mailingList', notThere, companyUser)).resolves.toBeDefined()
    })
})
