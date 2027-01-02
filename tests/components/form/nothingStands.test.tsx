import { capabilities, ownerNoteCapabilities, ProbedNoteSubmitter } from './boundFixtures'
import { Session } from '@/auth/session/Session'
import { Form } from '@/components/Form/Form'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))

const { from, under, bind } = ClientCapabilities
const owned = { params: { noteId: 1 }, implementationParams: { ownerId: 7 }, authorizerData: { allowed: true } }

describe('what a form and its gates are given that stands for no form', () => {
    test('a capability that was given none', () => {
        const capability = bind(under(from(ownerNoteCapabilities), 'update'), owned)

        // @ts-expect-error A form is mounted by its submitter.
        expect(rendered(<Form.Form submitter={capability} />)).toThrow('No form stands at update of')
        // @ts-expect-error A gate is given a submitter.
        expect(rendered(<Form.Allowed submitter={capability}>Knapp</Form.Allowed>)).toThrow('No form stands at update of')
    })

    test('a form that was given no capability', () => {
        // @ts-expect-error Its capability is set first.
        expect(rendered(<Form.Form submitter={ProbedNoteSubmitter} />)).toThrow('No form stands at the top of')
        // @ts-expect-error Its capability is set first.
        expect(rendered(<Form.Editable submitter={ProbedNoteSubmitter}>Knapp</Form.Editable>))
            .toThrow('No form stands at the top of')
    })

    test('a capability whose place was stepped to in a client file and then in a server file', () => {
        const inClientFile = under(from(capabilities), 'notes')
        const inServerFile = under(new Proxy(inClientFile, { has: () => false }), 'update')
        const inBrowser = { ...inServerFile, of: inClientFile }

        // @ts-expect-error A form is mounted by its submitter.
        expect(rendered(<Form.Form submitter={inBrowser} />)).toThrow('No form stands at notes.update of')
    })
})

function rendered(element: ReactElement) {
    return () => renderToStaticMarkup(element)
}
