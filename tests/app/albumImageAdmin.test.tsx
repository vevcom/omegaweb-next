import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { createActionError } from '@/services/actionError'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { maxImageCountInOneBatch } from '@/services/images/subservice/constants'
import { userPrivateSelection } from '@/services/users/constants'
import { insertTestUser } from 'tests/users'
import { activeMembersOf, testSession } from 'tests/utils'
import { below, mountedInFakeDocument, propsOf, textOf, until } from 'tests/fakeDocument'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import sharp from 'sharp'
import type { ReactNode } from 'react'
import type { UserFiltered } from '@/services/users/types'
import type { AnySession } from '@/auth/session/Session'
import type * as DynamicImageActions from '@/capabilities/images/dynamic/actions'

let mockSession: AnySession = Session.empty()
let mockUploadsLeft = Infinity
let mockTakesFiles = false
let mockAnswersLost = 0
const mockUpload = async () => {
    if (mockUploadsLeft === 0) return createActionError('BAD DATA', 'Ikke et bilde')
    mockUploadsLeft -= 1
    await createImage('Fjerde')
    return { success: true }
}

// The server has done what it was sent, and the answer is lost on its way back.
const mockAnswered = async (
    answer: ReturnType<typeof DynamicImageActions[
        'uploadImageToDynamicCollectionAction' | 'uploadManyImagesToDynamicCollectionAction'
    ]>,
) => {
    const answered = await answer
    if (mockAnswersLost === 0) return answered
    mockAnswersLost -= 1
    throw new Error('Failed to fetch')
}

// The page of an album is mounted as it is, but for what a browser or a request alone gives: the session, the
// router, what is in view and what is scrolled. An upload keeps the image without its file, unless the test takes
// files. The page is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('react-intersection-observer', () => ({ useInView: () => [() => undefined, false] }))
jest.mock('../../src/app/_components/ScrollIndicator/ScrollArea', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_capabilities/images/dynamic/actions', () => {
    const actual = jest.requireActual<typeof DynamicImageActions>('../../src/app/_capabilities/images/dynamic/actions')
    return {
        ...actual,
        uploadImageToDynamicCollectionAction: (
            ...args: Parameters<typeof actual.uploadImageToDynamicCollectionAction>
        ) => (mockTakesFiles ? mockAnswered(actual.uploadImageToDynamicCollectionAction(...args)) : mockUpload()),
        uploadManyImagesToDynamicCollectionAction: (
            ...args: Parameters<typeof actual.uploadManyImagesToDynamicCollectionAction>
        ) => (mockTakesFiles ? mockAnswered(actual.uploadManyImagesToDynamicCollectionAction(...args)) : mockUpload()),
    }
})
const loading = Promise.all([
    import('@/app/(omegaweb)/image-collections/dynamic/[name]/DynamicCollectionPanel'),
    import('@/contexts/PopUp'),
    import('@/contexts/PageTitle'),
])
let DynamicCollectionPanel: Awaited<typeof loading>[0]['default']
let PopUpProvider: Awaited<typeof loading>[1]['default']
let PageTitleProvider: Awaited<typeof loading>[2]['PageTitleProvider']

let unmounts: (() => Promise<void>)[] = []
let readers: number
let administrators: number
let collectionId: number

beforeAll(async () => {
    const [panel, popUp, pageTitle] = await loading
    DynamicCollectionPanel = panel.default
    PopUpProvider = popUp.default
    PageTitleProvider = pageTitle.PageTitleProvider
    readers = await createGroup('album-readers')
    administrators = await createGroup('album-administrators')
})

beforeEach(async () => {
    mockUploadsLeft = Infinity
    mockTakesFiles = false
    mockAnswersLost = 0
    const { id } = await prisma.imageCollection.create({
        data: {
            name: 'Vårball',
            visibilityRegular: { create: {} },
            visibilityAdmin: { create: {} },
        },
    })
    collectionId = id
    for (const name of ['Første', 'Andre', 'Tredje']) await createImage(name)
})

afterEach(async () => {
    for (const unmount of unmounts) await unmount()
    unmounts = []
    await prisma.imageCollection.delete({ where: { id: collectionId } })
    await prisma.storeFile.deleteMany({ where: { name: { startsWith: 'album-' } } })
})

describe('changing and deleting one image of an album', () => {
    test('is offered at each image to one who administrates the album and to IMAGE_ADMIN', async () => {
        for (const session of [activeIn(administrators), testSession({ permissions: ['IMAGE_ADMIN'] })]) {
            const page = await openedBy(session)
            expect(page.tiles()).toEqual([
                ['Åpne Første', 'Rediger Første'],
                ['Åpne Andre', 'Rediger Andre'],
                ['Åpne Tredje', 'Rediger Tredje'],
            ])

            await page.press('Rediger Andre')
            expect(page.popUp()).toEqual(['Lukk', 'Oppdater', 'Slett bilde'])
        }
    })

    test('is not offered to one who may only see the album, nor to a visitor', async () => {
        for (const session of [activeIn(readers), Session.empty()]) {
            const page = await openedBy(session)
            expect(page.tiles()).toEqual([['Åpne Første'], ['Åpne Andre'], ['Åpne Tredje']])
        }
    })

    test('a new name and credit are saved, and the image is shown with them where it stands', async () => {
        const page = await openedBy(activeIn(administrators))

        await page.press('Rediger Andre')
        await page.type('Navn', 'Kaka')
        await page.type('Kreditert', 'Harambe')
        await page.press('Oppdater')
        await page.until(() => page.tiles()[1].includes('Rediger Kaka'))

        expect(page.tiles().map(([, admin]) => admin)).toEqual(['Rediger Første', 'Rediger Kaka', 'Rediger Tredje'])
        expect(await prisma.image.findMany({
            where: { collectionId },
            select: { name: true, alt: true, credit: true },
            orderBy: { id: 'asc' },
        })).toEqual([
            { name: 'Første', alt: 'Første bilde', credit: null },
            { name: 'Kaka', alt: 'Andre bilde', credit: 'Harambe' },
            { name: 'Tredje', alt: 'Tredje bilde', credit: null },
        ])
    })

    test('a deletion asks first, and then the image is gone from the album and the page, and the others stand', async () => {
        const page = await openedBy(activeIn(administrators))

        await page.press('Rediger Andre')
        await page.press('Slett bilde')
        expect(page.text()).toContain('Er du sikker på at du vil slette bildet «Andre»?')
        expect(await prisma.image.count({ where: { collectionId } })).toBe(3)

        await page.press('Ja')
        await page.until(() => page.tiles().length < 3)
        expect(page.tiles().map(([, admin]) => admin)).toEqual(['Rediger Første', 'Rediger Tredje'])
        expect(await prisma.image.findMany({
            where: { collectionId },
            select: { name: true },
            orderBy: { id: 'asc' },
        })).toEqual([{ name: 'Første' }, { name: 'Tredje' }])
    })

    test('is shown on the page also when the pop-up is closed before the answer', async () => {
        const page = await openedBy(activeIn(administrators))

        await page.press('Rediger Andre')
        await page.type('Navn', 'Kaka')
        await page.press('Oppdater')
        await page.press('Lukk')
        expect(page.popUp()).toEqual([])
        await page.until(() => page.tiles()[1].includes('Rediger Kaka'))

        await page.press('Rediger Første')
        await page.press('Slett bilde')
        await page.press('Ja')
        await page.press('Lukk')
        await page.until(() => page.tiles().length < 3)
        expect(page.tiles().map(([, admin]) => admin)).toEqual(['Rediger Kaka', 'Rediger Tredje'])
    })
})

describe('what is uploaded to an album', () => {
    test.each(['many', 'one'] as const)('is shown also when the pop-up is closed before the answer, %s', async count => {
        const page = await openedBy(activeIn(administrators))
        const file = new File(['bilde'], 'fjerde.png', { type: 'image/png' })

        await page.press('Last opp bilder til Vårball')
        if (count === 'one') {
            await page.press('Last opp ett bilde')
            await page.type('Navn', 'Fjerde')
            await page.type('Alternativ tekst', 'Fjerde bilde')
        }
        await page.choose([file])
        await page.press('Last opp')
        await page.press('Lukk')
        expect(page.popUp()).toEqual([])

        await page.until(() => page.tiles().length === 4)
        expect(page.tiles()[3]).toEqual(['Åpne Fjerde', 'Rediger Fjerde'])
    })

    test('is shown also when a later part of it is refused, and the pop-up says why', async () => {
        const page = await openedBy(activeIn(administrators))
        mockUploadsLeft = 1

        await page.press('Last opp bilder til Vårball')
        await page.choose(Array.from(
            { length: maxImageCountInOneBatch + 1 },
            (_, index) => new File(['bilde'], `bilde ${index}.png`, { type: 'image/png' }),
        ))
        await page.press('Last opp')

        await page.until(() => page.tiles().flat().includes('Rediger Fjerde'))
        expect(page.text()).toContain('Ikke et bilde')
    })

    test('is saved once however often it is sent again after an image of it is refused', async () => {
        mockTakesFiles = true
        const page = await openedBy(activeIn(administrators))
        const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer()
        const damaged = new File(['ikke et bilde'], 'skadet.png', { type: 'image/png' })

        await page.press('Last opp bilder til Vårball')
        await page.choose([
            new File([image], 'fjerde.png', { type: 'image/png' }),
            damaged,
            new File([image], 'femte.png', { type: 'image/png' }),
        ])
        await page.press('Last opp')
        await page.until(() => page.text().includes('Filtypen må være en av'))
        await page.press('Last opp')
        await page.until(() => page.popUp().includes('Last opp'))
        await page.press('Fjern skadet.png')
        await page.press('Last opp')
        await page.until(() => page.tiles().flat().includes('Rediger Bilde'))

        const images = await prisma.image.findMany({ where: { collectionId }, orderBy: { id: 'asc' } })
        expect(images.map(({ alt }) => alt).slice(3)).toEqual(['fjerde', 'femte'])
    })

    test('is saved once when the answer is lost and it is sent again with more images added', async () => {
        mockTakesFiles = true
        mockAnswersLost = 1
        const page = await openedBy(await signedInAdministrator('albumadministrator'))
        const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer()
        const png = (name: string) => new File([image], `${name}.png`, { type: 'image/png' })

        await page.press('Last opp bilder til Vårball')
        await page.choose([png('fjerde'), png('femte')])
        await page.press('Last opp')
        await page.until(() => page.text().includes('En ukjent feil har oppstått'))
        await page.choose([png('sjette')])
        await page.press('Last opp')
        await page.until(async () => await prisma.image.count({ where: { collectionId } }) >= 6)
        await page.until(() => page.popUp().includes('Last opp') === false)

        const images = await prisma.image.findMany({ where: { collectionId }, orderBy: { id: 'asc' } })
        expect(images.map(({ alt }) => alt).slice(3)).toEqual(['fjerde', 'femte', 'sjette'])
        expect(page.text()).not.toContain('En ukjent feil har oppstått')
    })

    test('is saved once when it is one image whose answer is lost, and it is sent again', async () => {
        mockTakesFiles = true
        mockAnswersLost = 1
        const page = await openedBy(await signedInAdministrator('albumadministrator2'))
        const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer()

        await page.press('Last opp bilder til Vårball')
        await page.press('Last opp ett bilde')
        await page.type('Navn', 'Fjerde')
        await page.type('Alternativ tekst', 'Fjerde bilde')
        await page.choose([new File([image], 'fjerde.png', { type: 'image/png' })])
        await page.press('Last opp')
        await page.until(() => page.text().includes('En ukjent feil har oppstått'))
        await page.press('Last opp')
        await page.until(() => page.popUp().length === 0)

        const images = await prisma.image.findMany({ where: { collectionId }, orderBy: { id: 'asc' } })
        expect(images.map(({ name }) => name).slice(3)).toEqual(['Fjerde'])
    })
})

test('the large view says that an image whose credit is stored empty is credited no one', async () => {
    await prisma.image.updateMany({ where: { collectionId }, data: { credit: '' } })
    const page = await openedBy(Session.empty())

    await page.press('Åpne Første')
    expect(page.text()).toContain('Kreditert:ingen')
})

function activeIn(groupId: number, user?: UserFiltered) {
    return testSession({ user, memberships: [{ groupId, order: 105, active: true, admin: false }] })
}

/** An administrator who is someone, whose acts the guard against retries can tell apart. */
async function signedInAdministrator(username: string) {
    const { id } = await insertTestUser(username)
    const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
    return activeIn(administrators, user)
}

async function createImage(name: string) {
    await prisma.image.create({
        data: {
            name,
            type: 'RASTER',
            extOriginal: 'png',
            alt: `${name} bilde`,
            collection: { connect: { id: collectionId } },
            originalFile: { create: { name: `album-${name}.png`, purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' } },
        },
    })
}

async function createGroup(shortName: string) {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    const { id } = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: shortName, shortName } } },
    })
    return id
}

/** The page of the album as the session sees it, once its images are read. */
async function openedBy(session: AnySession) {
    mockSession = session
    const collection = await dynamicImageOperations.readCollection.internalCall({ params: { collectionId } })
    // A browser's, by which the field of several files hands its input those chosen.
    Object.assign(globalThis, { DataTransfer: class { items = { add: () => undefined } } })
    const doubleLevelVisibility = {
        regularLevel: { requirements: [] },
        adminLevel: { requirements: [{ conditions: [activeMembersOf(administrators)] }] },
    }
    const page = await mountedInFakeDocument(
        <PageTitleProvider>
            <PopUpProvider>
                <DynamicCollectionPanel collection={collection} doubleLevelVisibility={doubleLevelVisibility} />
            </PopUpProvider>
        </PageTitleProvider>
    )
    unmounts.push(page.unmount)

    const { all } = page
    const allIn = (part: FakeNode, tag: string) => below(part).filter(node => node.nodeName === tag)
    const buttonsIn = (part: FakeNode) => allIn(part, 'BUTTON').map(nameOf)
    // The innermost element around an image and its buttons.
    const tiles = () => all('IMG').map(image => (
        all('DIV').filter(div => below(div).includes(image) && allIn(div, 'BUTTON').length > 0).at(-1)
    )).map(tile => (tile ? buttonsIn(tile) : []))
    await until(() => tiles().length === 3)

    return {
        tiles,
        until,
        text: page.text,
        /** The buttons of the open pop-up. */
        popUp: () => all('DIALOG').flatMap(buttonsIn),
        type: (field: string, value: string) => {
            const { htmlFor } = propsOf(found('LABEL', label => textOf(label) === field))
            return page.typeIn(found('INPUT', input => propsOf(input).id === htmlFor), value)
        },
        choose: (files: File[]) => page.chooseFiles(found('INPUT', input => propsOf(input).type === 'file'), files),
        press: page.press,
    }

    function found(tag: string, isIt: (node: FakeNode) => boolean) {
        const node = all(tag).find(isIt)
        if (!node) throw new Error(`No such ${tag} on the page.`)
        return node
    }
}

type FakeNode = Parameters<typeof below>[0]

/** The accessible name of a button. */
function nameOf(button: FakeNode) {
    return propsOf(button)['aria-label'] ?? textOf(button)
}
