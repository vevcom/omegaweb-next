import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { EditModeContext } from '@/contexts/EditMode'
import { PopUpContext } from '@/contexts/PopUp'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the page the browser is on are read from providers a page has, so a form here is
// given them by mocks, and its action is called with the session of a visitor. What renders a form is imported
// after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
// A render on the server runs no effect and keeps no element, so each form's store is taken as it is made, and
// each <form>'s props as it is rendered, for the test to do what a field and a press of the button would.
jest.mock('../../../src/app/_components/Form/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            const store = actual.createFormStore(...args)
            mockStores.push(store)
            return store
        },
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTakingForms(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTakingForms(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTakingForms(args)) }
})
const loading = Promise.all([
    import('./submitterFixtures'),
    import('@/components/Form/Form'),
    import('@/components/Submitter/Submitter'),
])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']
let Submitter: Awaited<typeof loading>[2]['Submitter']

beforeAll(async () => {
    const [loadedFixtures, loadedForm, loadedSubmitter] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
    Submitter = loadedSubmitter.Submitter
})

beforeEach(() => {
    mockStores.length = 0
    mockForms.length = 0
    mockRouter.push.mockClear()
    Object.values(fixtures.received).forEach(calls => {
        calls.length = 0
    })
})

afterEach(() => {
    jest.useRealTimers()
})

describe('a plain form mounted with Form.Form', () => {
    test('renders its body with what it is given, and submits its values with its params', async () => {
        const { RenameSubmitter, received } = fixtures
        const rendered = renderToStaticMarkup(
            <Form.Form
                submitter={Submitter.bind(RenameSubmitter, { params: { id: 7 }, authorizerData: { allowed: true } })}
                defaultValues={{ name: 'Hei' }}
                submitText="Lagre"
            />
        )
        expect(rendered).toContain('value="Hei"')
        expect(rendered).toContain('Lagre')

        await typedAndSubmitted({ name: 'Ny' })
        expect(received.rename).toEqual([{ id: 7, name: 'Ny' }])
    })

    test('renders its fallback where its authorizer refuses, and nothing without one', () => {
        const { RenameSubmitter } = fixtures
        const rendered = (fallback?: ReactNode) => renderToStaticMarkup(
            <Form.Form
                submitter={Submitter.bind(RenameSubmitter, { params: { id: 7 }, authorizerData: { allowed: false } })}
                fallback={fallback}
            />
        )

        expect(rendered(<p>Ikke ditt</p>)).toBe('<p>Ikke ditt</p>')
        expect(rendered()).toBe('')
    })
})

describe('a body with values of its own', () => {
    test('is rendered with those given at the mount', () => {
        const { ProbedSubmitter } = fixtures
        const rendered = renderToStaticMarkup(
            <Form.Form
                submitter={Submitter.bind(ProbedSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })}
                props={{ label: 'Merket' }}
            />
        )
        expect(rendered).toContain('Merket')
    })

    test('throws when it is mounted without them, as a page the compiler did not see would', () => {
        const { ProbedSubmitter } = fixtures
        expect(() => renderToStaticMarkup(
            // @ts-expect-error -- the compiler holds a mount to the form's own values
            <Form.Form
                submitter={Submitter.bind(ProbedSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })}
            />
        )).toThrow('A form that takes props of its own was mounted without them.')
    })
})

describe('the gates', () => {
    test('Form.Form with editMode shows its form only while its authorizer passes and edit mode is on', () => {
        const { RenameSubmitter } = fixtures
        const rendered = (allowed: boolean, editing: boolean) => renderToStaticMarkup(
            <InEditMode editing={editing}>
                <Form.Form
                    submitter={Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed } })}
                    editMode
                    fallback={<i>Navnet</i>}
                />
            </InEditMode>
        )

        expect(rendered(true, true)).toContain('<form')
        expect(rendered(true, false)).toBe('<i>Navnet</i>')
        expect(rendered(false, true)).toBe('<i>Navnet</i>')
    })

    test('with "overlay" draws the pencil over its box in edit mode, and keeps the form for the pop-up', () => {
        const { RenameSubmitter } = fixtures
        const rendered = (editing: boolean) => renderToStaticMarkup(
            <WithPopUps><InEditMode editing={editing}>
                <Form.Form
                    submitter={Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })}
                    editMode="overlay"
                />
            </InEditMode></WithPopUps>
        )

        expect(rendered(true)).toContain('fa-pencil')
        expect(rendered(true)).not.toContain('<form')
        expect(rendered(false)).toBe('')
    })

    test('Form.Editable and Form.Allowed of a plain submitter are decided with the authorizer\'s data bound to it', () => {
        const { RenameSubmitter } = fixtures
        const rendered = (allowed: boolean, editing: boolean) => {
            const rename = Submitter.bind(RenameSubmitter, { authorizerData: { allowed } })
            return [
                renderToStaticMarkup(<InEditMode editing={editing}>
                    <Form.Editable submitter={rename} fallback={<i>Nei</i>}>Redigerbar</Form.Editable>
                </InEditMode>),
                renderToStaticMarkup(<InEditMode editing={editing}>
                    <Form.Allowed submitter={rename} fallback={<i>Nei</i>}>Knappen</Form.Allowed>
                </InEditMode>),
            ]
        }

        expect(rendered(true, true)).toEqual(['Redigerbar', 'Knappen'])
        expect(rendered(true, false)).toEqual(['<i>Nei</i>', 'Knappen'])
        expect(rendered(false, true)).toEqual(['<i>Nei</i>', '<i>Nei</i>'])
    })

    test('of an implemented submitter are decided with the authorizer\'s data its owner bound', () => {
        const rendered = (allowed: boolean, editing: boolean) => {
            const update = notes({ update: allowed, destroy: !allowed }).update
            return [
                renderToStaticMarkup(<InEditMode editing={editing}>
                    <Form.Editable submitter={update} fallback={<i>Nei</i>}>Redigerbar</Form.Editable>
                </InEditMode>),
                renderToStaticMarkup(<InEditMode editing={editing}>
                    <Form.Allowed submitter={update} fallback={<i>Nei</i>}>Knappen</Form.Allowed>
                </InEditMode>),
            ]
        }

        expect(rendered(true, true)).toEqual(['Redigerbar', 'Knappen'])
        expect(rendered(true, false)).toEqual(['<i>Nei</i>', 'Knappen'])
        expect(rendered(false, true)).toEqual(['<i>Nei</i>', '<i>Nei</i>'])
    })

    test('Form.Allowed given anyOf is shown to those any of its submitters lets in, and its fallback to the others', () => {
        const rendered = (update: boolean, destroy: boolean) => {
            const bound = notes({ update, destroy })
            return renderToStaticMarkup(
                <Form.Allowed anyOf={[bound.update, bound.destroy]} fallback={<i>Nei</i>}>
                    Knappen
                </Form.Allowed>
            )
        }

        expect(rendered(true, false)).toBe('Knappen')
        expect(rendered(false, true)).toBe('Knappen')
        expect(rendered(true, true)).toBe('Knappen')
        expect(rendered(false, false)).toBe('<i>Nei</i>')
    })
})

describe('an owner\'s capabilities bound with its values', () => {
    test('are stepped down to by key, to an entry whose form mounts with the authorizer\'s data of its own key', () => {
        const { update, destroy } = notes({ update: true, destroy: false })
        const params = { params: { noteId: 1 } }

        expect(
            renderToStaticMarkup(<Form.Form submitter={Submitter.bind(update, params)} fallback="Nei" />),
        ).toContain('<form')
        expect(renderToStaticMarkup(<Form.Form submitter={Submitter.bind(destroy, params)} fallback="Nei" />)).toBe('Nei')
    })

    test('submit for the owner, with its implementation params', async () => {
        const { received } = fixtures
        renderToStaticMarkup(<Form.Form
            submitter={Submitter.bind(notes({ update: true, destroy: true }).update, { params: { noteId: 1 } })}
            defaultValues={{ text: '' }}
        />)

        await typedAndSubmitted({ text: 'Notert' })
        expect(received.note).toEqual([{ text: 'Notert' }])
    })

    test('say where no form stands, for a place no step made or one that stops at a group', () => {
        const update = Submitter.bind(notes({ update: true, destroy: true }).update, { params: { noteId: 1 } })
        const standingAt = (at: string[]) => ({
            ...update,
            steps: [...at.map(key => ({ under: key })), ...update.steps.filter(step => !('under' in step))],
        })
        const mounted = (at: string[]) => () => renderToStaticMarkup(<Form.Form submitter={standingAt(at)} />)
        const gated = (at: string[]) => () => renderToStaticMarkup(
            <Form.Allowed submitter={standingAt(at)}>Knapp</Form.Allowed>
        )

        expect(mounted(['nope'])).toThrow('No form stands at nope of')
        expect(mounted([])).toThrow('No form stands at the top')
        expect(gated(['__proto__'])).toThrow('No form stands at __proto__')
        expect(gated(['update', 'params'])).toThrow('No form stands at update.params')
    })
})

describe('what a form does', () => {
    test('navigates after a save to where navigateOnSuccess says, from what it is given', async () => {
        const { CreateSubmitter, received } = fixtures
        jest.useFakeTimers()
        renderToStaticMarkup(<Form.Form submitter={CreateSubmitter} props={{}} navigateWith="/steder" />)

        await typedAndSubmitted({ name: 'b' })
        expect(received.create).toEqual([{ name: 'b' }])
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push).toHaveBeenCalledWith('/steder/b')
    })

    test('with submitButton={false} has only the Form.SubmitButton its body places', () => {
        const { CreateSubmitter } = fixtures
        const rendered = (submitButton: boolean) => renderToStaticMarkup(
            <Form.Form submitter={CreateSubmitter} props={{}} navigateWith="/" submitButton={submitButton} />
        )

        expect(rendered(false).match(/<button/g)).toHaveLength(1)
        expect(rendered(false)).toContain('Lag den')
        expect(rendered(true).match(/<button/g)).toHaveLength(2)
    })

    test('a result is shown by the body, given nothing before a save', () => {
        const { CreateSubmitter } = fixtures
        const rendered = renderToStaticMarkup(<Form.Form submitter={CreateSubmitter} props={{}} navigateWith="/" />)
        expect(rendered).toContain('Ingen ennå')
    })

    test('a form of a member starts from its discriminator and sends it, also with no field', async () => {
        const { ButtonSubmitter, received } = fixtures
        renderToStaticMarkup(<Form.Form submitter={ButtonSubmitter} defaultValues={{ name: 'Band', committeeId: 3 }} />)

        expect(mockStores[0].value('type')).toBe('COMMITTEE')
        await typedAndSubmitted({ name: 'Band', committeeId: 3 })
        expect(received.group).toEqual([{ type: 'COMMITTEE', name: 'Band', committeeId: 3 }])
    })

    test('of a sub-contract holds the data to the schema of the owner whose capability it is given', async () => {
        const { UpdateShortNoteSubmitter, received } = fixtures
        renderToStaticMarkup(
            <Form.Form submitter={Submitter.bind(UpdateShortNoteSubmitter, { params: { noteId: 1 } })} />
        )

        const [store] = await typedAndSubmitted({ text: 'langt' })
        expect(store.errors('text')).toEqual([expect.objectContaining({ message: 'Høyst 4 tegn' })])
        expect(received.note).toEqual([])
    })

    test('with autosave renders no <form> and saves a field when it is left', async () => {
        const { PlaceSubmitter, received } = fixtures
        jest.useFakeTimers()
        const rendered = renderToStaticMarkup(
            <Form.Form submitter={PlaceSubmitter} autosave defaultValues={{ name: 'a' }} />
        )
        expect(rendered).not.toContain('<form')

        const [store] = mockStores
        store.mount('name', '')
        store.mount('location', '')
        store.setValue('location', 'Lerkendal')
        store.leave('location')
        await jest.advanceTimersByTimeAsync(0)
        expect(received.create).toEqual([{ name: 'a', location: 'Lerkendal' }])
    })

    test('a step throws in a form that saves itself', () => {
        const { StepInAutosaveSubmitter } = fixtures
        expect(() => renderToStaticMarkup(<Form.Form submitter={StepInAutosaveSubmitter} autosave />))
            .toThrow('A step is inside a form that saves itself')
    })

    test('with saveBar says whether anything is unsaved', () => {
        const { RenameSubmitter } = fixtures
        expect(renderToStaticMarkup(
            <Form.Form
                submitter={Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })}
                saveBar
            />
        )).toContain('Alt er lagret.')
    })

    test('a kind of the form\'s own renders as its field, and the soft check finds what its values lack', () => {
        const { PlaceSubmitter } = fixtures
        const rendered = renderToStaticMarkup(<Form.Form submitter={PlaceSubmitter} defaultValues={{ name: 'hei' }} />)

        expect(rendered).toContain('<b>HEI</b>')
        mockStores[0].mount('location', '')
        expect(mockStores[0].softIssues('location')).toEqual([expect.objectContaining({ message: 'Sett et sted' })])
    })
})

/**
 * The owner's notes, bound with the authorizer's data of each entry, and the forms of the update and the destroy
 * implemented.
 */
function notes(allowed: { update: boolean, destroy: boolean }) {
    const { UpdateNoteSubmitter, DestroyNoteSubmitter, ownerNoteCapabilities } = fixtures
    const bound = ClientCapabilities.bind(ClientCapabilities.from(ownerNoteCapabilities), {
        implementationParams: { ownerId: 1 },
        authorizerData: { update: { allowed: allowed.update }, destroy: { allowed: allowed.destroy } },
    })
    return {
        update: Submitter.setCapability(UpdateNoteSubmitter, ClientCapabilities.under(bound, 'update')),
        destroy: Submitter.setCapability(DestroyNoteSubmitter, ClientCapabilities.under(bound, 'destroy')),
    }
}

/** Mounts the given values in the form last rendered, as its fields would, and presses its button. */
async function typedAndSubmitted(values: Record<string, unknown>) {
    const [store] = mockStores
    for (const [name, value] of Object.entries(values)) {
        store.mount(name, typeof value === 'string' ? '' : undefined)
        store.setValue(name, value)
    }
    await mockForms[0].onSubmit({ preventDefault: () => undefined })
    return mockStores
}

function InEditMode({ editing, children }: { editing: boolean, children: ReactNode }) {
    return <EditModeContext.Provider value={{
        editMode: editing,
        setEditMode: () => undefined,
        somethingToEdit: false,
        addEditableContent: () => undefined,
        removeEditableContent: () => undefined,
    }}>{children}</EditModeContext.Provider>
}

function WithPopUps({ children }: { children: ReactNode }) {
    return <PopUpContext.Provider value={{
        show: () => undefined,
        remove: () => undefined,
        keyOfCurrentNode: undefined,
        container: null,
    }}>{children}</PopUpContext.Provider>
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
