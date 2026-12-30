import { Session } from '@/auth/session/Session'
import { createFormStore } from '@/components/Form/formStore'
import { SubmitError, UnstyledSubmitButton } from '@/components/Form/SubmitParts'
import { SubmitterContext, submitterStateOf } from '@/components/Form/submitterContext'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FormStore } from '@/components/Form/formStore'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session and the router are read from providers a page has, so a form here is given them by mocks. What
// renders a form is imported after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = Promise.all([import('./resultFixtures'), import('@/components/Form/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

describe('the form\'s own submit button', () => {
    test('shows the content and takes the class it is given, also where it asks a confirmation', () => {
        const { RenameSubmitter } = fixtures
        const plain = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            submitText={<b>↑</b>}
            buttonClassName="w-auto!"
            props={{ inside: null }}
        />)
        const confirmed = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            submitText={<b>↑</b>}
            buttonClassName="w-auto!"
            confirmation="Sikker?"
            props={{ inside: null }}
        />)

        expect(plain).toMatch(/<button[^>]*class="[^"]*w-auto![^>]*type="submit"[^>]*><b>↑<\/b><\/button>/)
        expect(confirmed).toMatch(/<button[^>]*class="[^"]*w-auto![^>]*type="submit"[^>]*><b>↑<\/b><\/button>/)
    })
})

describe('a placed submit button', () => {
    test('takes the submitter\'s colour when given none, and the look it is given', () => {
        const { RenameSubmitter } = fixtures
        const ofSubmitter = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            submitButton={false}
            submitColor="error"
            props={{ inside: <Form.SubmitButton.Styled>Slett</Form.SubmitButton.Styled> }}
        />)
        const ofItsOwn = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            submitButton={false}
            submitColor="error"
            props={{
                inside: <Form.SubmitButton.Styled color="neutral" className="w-auto!">Flytt opp</Form.SubmitButton.Styled>,
            }}
        />)

        expect(ofSubmitter).toContain('btn-error')
        expect(ofItsOwn).toContain('btn-neutral')
        expect(ofItsOwn).toContain('w-auto!')
        expect(ofItsOwn).not.toContain('btn-error')
    })

    test('asks its confirmation with a submit button, which Enter in a field presses', () => {
        const { RenameSubmitter } = fixtures
        const button = <Form.SubmitButton.Styled confirmation="Sikker?">Slett</Form.SubmitButton.Styled>
        const rendered = renderToStaticMarkup(
            <Form.Form submitter={RenameSubmitter} submitButton={false} props={{ inside: button }} />
        )

        expect(rendered).toMatch(/<button[^>]*type="submit"[^>]*>Slett<\/button>/)
    })

    test('is refused inside a form that saves itself, which renders no form for it to submit', () => {
        const { RenameSubmitter } = fixtures
        const savingItself = (inside: ReactNode) => renderToStaticMarkup(
            <Form.Form submitter={RenameSubmitter} autosave props={{ inside }} />
        )

        expect(() => savingItself(<Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled>))
            .toThrow('Form.SubmitButton.Styled is inside a form that saves itself')
        expect(() => savingItself(<Form.SubmitButton.Unstyled>↑</Form.SubmitButton.Unstyled>))
            .toThrow('Form.SubmitButton.Unstyled is inside a form that saves itself')
    })
})

test('a button is unavailable as the success shows, unless something was typed while the save was under way', () => {
    const buttons = <>
        <Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled>
        <UnstyledSubmitButton>↑</UnstyledSubmitButton>
    </>
    const store = createFormStore(() => [])
    store.mount('name', '')
    store.startSubmit()
    store.succeed()
    expect(unavailable(store, buttons)).toEqual(['true', 'true'])

    store.setValue('name', 'a')
    store.startSubmit()
    store.setValue('name', 'b')
    expect(unavailable(store, buttons)).toEqual(['true', 'true'])
    store.succeed()
    expect(unavailable(store, buttons)).toEqual(['false', 'false'])
})

describe('a disabled submitter', () => {
    test('disables its own button, a placed one and the button that opens a confirmation', () => {
        const { RenameSubmitter } = fixtures
        const own = renderToStaticMarkup(
            <Form.Form submitter={RenameSubmitter} disabled submitText="Lagre" props={{ inside: null }} />
        )
        const placed = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            disabled
            submitButton={false}
            props={{ inside: <Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled> }}
        />)
        const confirmed = renderToStaticMarkup(<Form.Form
            submitter={RenameSubmitter}
            disabled
            submitButton={false}
            props={{ inside: <Form.SubmitButton.Styled confirmation="Er du sikker?">Slett</Form.SubmitButton.Styled> }}
        />)
        const enabled = renderToStaticMarkup(
            <Form.Form submitter={RenameSubmitter} submitText="Lagre" props={{ inside: null }} />
        )

        expect(own).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Lagre<\/button>/)
        expect(placed).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Lagre<\/button>/)
        expect(confirmed).toMatch(/<button[^>]*type="submit"[^>]*disabled=""[^>]*>Slett<\/button>/)
        expect(enabled).not.toContain('disabled=""')
    })
})

test('the error under the shared button is an alert', () => {
    const store = createFormStore(() => [])
    store.startSubmit()
    store.refuse([{ message: 'Noe gikk galt' }])

    expect(renderedUnder(store, <Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled>))
        .toMatch(/<p role="alert"[^>]*>Noe gikk galt<\/p>/)
})

describe('the unstyled submit button and the error the shared button shows', () => {
    test('the button submits the form with no look of its own, and is disabled with the form', () => {
        const store = createFormStore(() => [])
        const button = <UnstyledSubmitButton className="arrow" aria-label="Flytt opp">↑</UnstyledSubmitButton>

        expect(renderedUnder(store, button))
            .toBe('<button type="submit" class="arrow" aria-label="Flytt opp" aria-disabled="false">↑</button>')
        expect(renderedUnder(store, button, { disabled: true })).toContain('disabled=""')
        store.startSubmit()
        expect(renderedUnder(store, button)).toContain('aria-disabled="true"')
    })

    test('the error shows nothing until the submit is refused, and nothing while the next is under way', () => {
        const store = createFormStore(() => [])

        expect(renderedUnder(store, <SubmitError />)).toBe('')
        store.startSubmit()
        store.refuse([{ message: 'Noe gikk galt' }])
        expect(renderedUnder(store, <SubmitError />)).toBe('<p role="alert" class="text-error">Noe gikk galt</p>')
        store.startSubmit()
        expect(renderedUnder(store, <SubmitError />)).toBe('')
    })
})

test.each([
    { name: 'Delete', icon: 'trash' },
    { name: 'Unlink', icon: 'link-slash' },
    { name: 'Deactivate', icon: 'eye-slash' },
] as const)('Form.SubmitButton.Icon.$name shows its own icon, and has its label as name and tooltip', ({ name, icon }) => {
    const IconSubmitButton = Form.SubmitButton.Icon[name]
    const store = createFormStore(() => [])
    const rendered = renderedUnder(store, <IconSubmitButton label="Det den gjør" confirmation="Sikker?" />)

    expect(rendered).toMatch(/<button[^>]*title="Det den gjør"[^>]*aria-label="Det den gjør"/)
    expect(rendered).toContain(`data-icon="${icon}"`)
})

function unavailable(store: FormStore, buttons: ReactNode) {
    return Array.from(renderedUnder(store, buttons).matchAll(/aria-disabled="(\w+)"/g), ([, value]) => value)
}

function renderedUnder(store: FormStore, part: ReactNode, { disabled = false } = {}) {
    return renderToStaticMarkup(
        <SubmitterContext.Provider value={submitterStateOf(store, { disabled, submitColor: 'primary', rendersForm: true })}>
            {part}
        </SubmitterContext.Provider>
    ).replace(/\s+/g, ' ').replace(/class=" /g, 'class="').replace(/ "/g, '"')
}
