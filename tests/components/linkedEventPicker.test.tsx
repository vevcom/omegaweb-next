import { usePickText as mockUsePickText } from '#pickText'
import { PopUpContext } from '@/contexts/PopUp'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PropTypes as PopUpPropTypes } from '@/components/PopUp/PopUp'
import type { LinkableEvent, LinkedEvent } from '@/services/events/types'
import type { LanguageNode } from '@/lib/languages'
import type { ReactElement } from 'react'

let mockButtons = new Map<string, () => void>()

// The pop-up is shown where a provider shows it, and a render on the server takes no click, so each is replaced by
// what hands over what the picker gave it. The picker is imported after the mocks.
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children, customShowButton }: PopUpPropTypes) => <>{customShowButton?.(() => {})}{children}</>,
}))
jest.mock('../../src/app/_components/UI/Button', () => ({
    __esModule: true,
    default: ({ children, onClick }: { children: LanguageNode, onClick: () => void }) => {
        const shown = mockUsePickText()(children)
        mockButtons.set(mockTextOf(<>{shown}</>), onClick)
        return <button>{shown}</button>
    },
}))
const loading = import('@/components/Event/LinkedEventPicker')
let LinkedEventPicker: Awaited<typeof loading>['default']

beforeAll(async () => {
    LinkedEventPicker = (await loading).default
})

beforeEach(() => {
    mockButtons = new Map()
})

const saved: LinkedEvent = {
    id: 3,
    kind: 'COMPANY_PRESENTATION',
    name: 'Koblet presentasjon',
    published: true,
    takesRegistration: true,
}
const offered = ({ id, name }: Pick<LinkableEvent, 'id' | 'name'>): LinkableEvent => ({
    id,
    name,
    eventStart: new Date('2027-01-20T15:15:00Z'),
    published: false,
    company: null,
})
const linkable = [offered(saved), offered({ id: 9, name: 'Ledig presentasjon' })]

describe('the event picked to link to', () => {
    test('is the saved one until another is picked, which closes the pop-up', () => {
        const picker = renderedPicker(saved, undefined)
        expect(picker.markup).toContain('Koblet presentasjon')

        press('Ledig presentasjon')
        expect(picker.onPick.mock.calls).toEqual([[9]])
        expect(picker.closePopUp).toHaveBeenCalledTimes(1)
    })

    test('is left as it is saved when the saved one is picked again, and taken away by null', () => {
        const picker = renderedPicker(saved, 9)

        press('Koblet presentasjon')
        press('Fjern')
        expect(picker.onPick.mock.calls).toEqual([[undefined], [null]])
    })

    test('is left as it is saved when a pick is taken back from one who is shown no link, who may have one', () => {
        expect(renderedPicker(null, undefined).markup).toContain('Ingen')
        expect(mockButtons.has('Fjern')).toBe(false)

        const picker = renderedPicker(null, 9)
        press('Fjern')
        expect(picker.onPick.mock.calls).toEqual([[undefined]])
    })
})

function renderedPicker(savedEvent: LinkedEvent | null, picked: number | null | undefined) {
    const onPick = jest.fn<(eventId: number | null | undefined) => void>()
    const closePopUp = jest.fn()
    const markup = renderToStaticMarkup(
        <PopUpContext.Provider value={{ show: jest.fn(), remove: closePopUp, keyOfCurrentNode: undefined, container: null }}>
            <LinkedEventPicker
                label="Bedriftspresentasjon"
                saved={savedEvent}
                linkable={linkable}
                picked={picked}
                onPick={onPick}
            />
        </PopUpContext.Provider>
    )
    return { markup, onPick, closePopUp }
}

/** Presses the first button whose text starts with the words, since an event offered says its date after its name. */
function press(words: string) {
    const button = Array.from(mockButtons).find(([text]) => text.startsWith(words))
    if (!button) throw new Error(`No button says ${words}`)
    button[1]()
}

function mockTextOf(content: ReactElement) {
    return renderToStaticMarkup(content).replace(/<[^>]*>/g, '')
}
