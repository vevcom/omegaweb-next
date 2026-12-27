import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ReactNode } from 'react'
import type { Root } from 'react-dom/client'
import type { AnySession } from '@/auth/session/Session'
import type * as DynamicImageActions from '@/capabilities/images/dynamic/actions'

let mockSession: AnySession = Session.empty()
const mockUpload = async () => {
    await createImage('Fjerde')
    return { success: true }
}

// The page of an album is mounted as it is, but for what a browser or a request alone gives: the session, the
// router, what is in view and what is scrolled. An upload keeps the image without its file. The page is imported
// after the mocks, since an import at the top is run before them.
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
jest.mock('../../src/app/_capabilities/images/dynamic/actions', () => ({
    ...jest.requireActual<typeof DynamicImageActions>('../../src/app/_capabilities/images/dynamic/actions'),
    uploadImageToDynamicCollectionAction: () => mockUpload(),
    uploadManyImagesToDynamicCollectionAction: () => mockUpload(),
}))
const loading = Promise.all([
    import('@/app/(omegaweb)/image-collections/dynamic/[name]/DynamicCollectionPanel'),
    import('@/contexts/PopUp'),
    import('@/contexts/PageTitle'),
])
let DynamicCollectionPanel: Awaited<typeof loading>[0]['default']
let PopUpProvider: Awaited<typeof loading>[1]['default']
let PageTitleProvider: Awaited<typeof loading>[2]['PageTitleProvider']

let roots: Root[] = []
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
    await act(() => Promise.resolve(roots.forEach(root => root.unmount())))
    roots = []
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
        await page.choose(file)
        await page.press('Last opp')
        await page.press('Lukk')
        expect(page.popUp()).toEqual([])

        await page.until(() => page.tiles().length === 4)
        expect(page.tiles()[3]).toEqual(['Åpne Fjerde', 'Rediger Fjerde'])
    })
})

test('the large view says that an image whose credit is stored empty is credited no one', async () => {
    await prisma.image.updateMany({ where: { collectionId }, data: { credit: '' } })
    const page = await openedBy(Session.empty())

    await page.press('Åpne Første')
    expect(page.text()).toContain('Kreditert:ingen')
})

function activeIn(groupId: number) {
    return testSession({ memberships: [{ groupId, order: 105, active: true, admin: false }] })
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
    const document = elementsOnlyDocument()
    Object.assign(globalThis, {
        IS_REACT_ACT_ENVIRONMENT: true,
        window: document.defaultView,
        document,
        // A browser's, by which the field of several files hands its input those chosen.
        DataTransfer: class {
            items = { add: () => undefined }
        },
    })
    if (!isElement(document.body)) throw new Error('The body is no element.')
    const root = createRoot(document.body)
    roots.push(root)
    const doubleLevelVisibility = {
        regularLevel: { requirements: [] },
        adminLevel: { requirements: [{ conditions: [activeMembersOf(administrators)] }] },
    }
    // An act given a function that returns no promise is not awaited, and its effects run after it.
    await act(() => Promise.resolve(root.render(
        <PageTitleProvider>
            <PopUpProvider>
                <DynamicCollectionPanel collection={collection} doubleLevelVisibility={doubleLevelVisibility} />
            </PopUpProvider>
        </PageTitleProvider>
    )))

    const all = (tag: string, within: FakeNode = document.body) => below(within).filter(node => node.nodeName === tag)
    const buttonsIn = (part: FakeNode) => all('BUTTON', part).map(nameOf)
    // The innermost element around an image and its buttons.
    const tiles = () => all('IMG').map(image => (
        all('DIV').filter(div => below(div).includes(image) && all('BUTTON', div).length > 0).at(-1)
    )).map(tile => (tile ? buttonsIn(tile) : []))
    const until = async (reached: () => boolean) => {
        for (let tries = 0; tries < 200 && !reached(); tries++) {
            await act(() => new Promise(resolve => {
                setTimeout(resolve, 20)
            }))
        }
        expect(reached()).toBe(true)
    }
    await until(() => tiles().length === 3)

    return {
        tiles,
        until,
        text: () => textOf(document.body),
        /** The buttons of the open pop-up. */
        popUp: () => all('DIALOG').flatMap(buttonsIn),
        type: (field: string, value: string) => act(() => {
            const id = propOf(found('LABEL', label => textOf(label) === field), 'htmlFor')
            const input = found('INPUT', shown => propOf(shown, 'id') === id)
            return Promise.resolve(call(input, 'onChange', { target: { value } }))
        }),
        choose: (file: File) => act(() => Promise.resolve(call(
            found('INPUT', input => propOf(input, 'type') === 'file'),
            'onChange',
            { target: { files: [file] }, preventDefault: () => undefined },
        ))),
        /** As a browser does: the click, and then the submit of the form around a button that submits. */
        press: (name: string) => act(() => {
            const button = found('BUTTON', shown => nameOf(shown) === name)
            const submit = () => call(
                found('FORM', around => below(around).includes(button)),
                'onSubmit',
                { preventDefault: () => undefined },
            )
            const preventDefault = jest.fn()
            if (propOf(button, 'onClick')) call(button, 'onClick', { currentTarget: button, preventDefault })
            if (propOf(button, 'type') === 'submit' && preventDefault.mock.calls.length === 0) submit()
            return Promise.resolve()
        }),
    }

    function found(tag: string, isIt: (node: FakeNode) => boolean) {
        const node = all(tag).find(isIt)
        if (!node) throw new Error(`No such ${tag} on the page.`)
        return node
    }
}

type FakeNode = { nodeType: number, nodeName?: string, nodeValue?: string, children?: FakeNode[] }

function below(node: FakeNode): FakeNode[] {
    return (node.children ?? []).flatMap(child => [child, ...below(child)])
}

function textOf(node: FakeNode) {
    return below(node).map(child => child.nodeValue ?? '').join('')
}

/** The accessible name of a button. */
function nameOf(button: FakeNode) {
    return propOf(button, 'aria-label') ?? textOf(button)
}

/** What React last gave the node of the name, among the props it keeps on it. */
function propOf(node: FakeNode, name: string) {
    const props = propsOf(node)
    if (typeof props !== 'object' || props === null) return undefined
    return new Map<string, unknown>(Object.entries(props)).get(name)
}

function propsOf(node: FakeNode): unknown {
    return Object.entries(node).find(([key]) => key.startsWith('__reactProps'))?.[1]
}

/** Calls what React calls of the event at the node. */
function call(node: FakeNode, handler: 'onChange' | 'onClick' | 'onSubmit', event: object): unknown {
    const props = propsOf(node)
    if (!hasHandler(props, handler)) throw new Error(`The node has no ${handler}.`)
    return props[handler](event)
}

function hasHandler<Handler extends string>(
    props: unknown,
    handler: Handler,
): props is Record<Handler, (event: object) => unknown> {
    return typeof props === 'object' && props !== null && typeof Object.entries(props)
        .find(([key]) => key === handler)?.[1] === 'function'
}

function isElement(node: unknown): node is Element {
    return typeof node === 'object' && node !== null && 'nodeType' in node && node.nodeType === 1
}

/** A document that holds only elements and their text, since the tests have no browser. */
function elementsOnlyDocument() {
    const listens = { addEventListener: () => undefined, removeEventListener: () => undefined }
    const view = { HTMLIFrameElement: class {}, ...listens }
    const document = {
        nodeType: 9,
        defaultView: view,
        activeElement: null,
        ...listens,
        createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
        createElement: (nodeName: string) => elementNode(nodeName.toUpperCase()),
        createElementNS: (_: string, nodeName: string) => elementNode(nodeName),
        body: elementNode('BODY'),
    }
    Object.assign(view, { document })
    return document

    function elementNode(nodeName: string) {
        const children: FakeNode[] = []
        return {
            nodeType: 1,
            nodeName,
            tagName: nodeName,
            children,
            options: [],
            style: { setProperty: () => undefined },
            get ownerDocument(): unknown {
                return document
            },
            namespaceURI: 'http://www.w3.org/1999/xhtml',
            onclick: null,
            ...listens,
            get form(): object | undefined {
                const form = below(document.body).find(node => node.nodeName === 'FORM' && below(node).includes(this))
                return form && {
                    reportValidity: () => true,
                    requestSubmit: () => call(form, 'onSubmit', { preventDefault: () => undefined }),
                }
            },
            focus: () => undefined,
            showModal: () => undefined,
            close: () => undefined,
            blur: () => undefined,
            setAttribute: () => undefined,
            removeAttribute: () => undefined,
            appendChild: (child: FakeNode) => children.push(child),
            insertBefore: (child: FakeNode, before: FakeNode) => children.splice(children.indexOf(before), 0, child),
            removeChild: (child: FakeNode) => children.splice(children.indexOf(child), 1),
            set textContent(text: string) {
                children.length = 0
                if (text !== '') children.push({ nodeType: 3, nodeValue: text })
            },
        }
    }
}
