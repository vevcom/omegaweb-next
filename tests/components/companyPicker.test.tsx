import { usePickText as mockUsePickText } from '#pickText'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { PopUpContext } from '@/contexts/PopUp'
import { testSession } from 'tests/utils'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { useContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { PropTypes as PopUpPropTypes } from '@/components/PopUp/PopUp'
import type { LanguageNode } from '@/lib/languages'
import type { Permission } from '@/prisma-generated-pn-types'
import type React from 'react'
import type { ReactNode } from 'react'

let mockSession: { loading: false, session: AnySession }
let mockSelection: React.ContextType<typeof CompanySelectionContext> = null
let mockButtons = new Map<ReactNode, () => void>()
let mockLearned: unknown[] = []

// A render on the server keeps no state between renders, so what the picker learned is kept here between them. The
// session is read from a provider a page has, the pop-up is shown where a provider shows it, and the companies are
// read through the server, so each is replaced by what hands over what the picker gave it. The picker is imported
// after the mocks.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useState: (initial: unknown) => {
        if (mockLearned.length === 0) mockLearned.push(initial)
        return [mockLearned[0], (next: unknown) => {
            mockLearned[0] = next
        }]
    },
}))
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children, customShowButton }: PopUpPropTypes) => <>{customShowButton?.(() => {})}{children}</>,
}))
jest.mock('../../src/contexts/paging/CompanyPaging', () => ({ CompanyPaging: {} }))
jest.mock('../../src/app/_components/Paging/Paging', () => ({
    Paging: { Provider: ({ children }: { children: ReactNode }) => children },
}))
jest.mock('../../src/app/_components/Company/CompanyChooser', () => ({
    __esModule: true,
    default: function CompanyChooser() {
        mockSelection = useContext(CompanySelectionContext)
        return null
    },
}))
jest.mock('../../src/app/_components/UI/Button', () => ({
    __esModule: true,
    default: ({ children, onClick }: { children: LanguageNode, onClick: () => void }) => {
        const shown = mockUsePickText()(children)
        mockButtons.set(shown, onClick)
        return <button>{shown}</button>
    },
}))
const loading = import('@/components/Company/CompanyPicker')
let CompanyPicker: Awaited<typeof loading>['default']

beforeAll(async () => {
    CompanyPicker = (await loading).default
})

beforeEach(() => {
    mockSelection = null
    mockButtons = new Map()
    mockLearned = []
})

const stored = { id: 3, name: 'Valgt AS' }
const other = { id: 9, name: 'Ny AS' }

describe('the company picked in a pop-up', () => {
    test('is named as the page gave it, and is taken away by a button', () => {
        const picker = renderedPicker(['COMPANY_USE'], stored.id)

        expect(picker.markup).toContain('Valgt AS')
        expect(Array.from(mockButtons.keys())).toEqual(['Bytt', 'Fjern'])
        mockButtons.get('Fjern')?.()
        expect(picker.onPick.mock.calls).toEqual([[null]])
    })

    test('may be none, which leaves nothing to take away', () => {
        const picker = renderedPicker(['COMPANY_USE'], null)

        expect(picker.markup).toContain('Ingen bedrift')
        expect(Array.from(mockButtons.keys())).toEqual(['Velg bedrift'])
    })

    test('is picked in the list, which closes the pop-up, and is named by the list from then on', () => {
        const picker = renderedPicker(['COMPANY_USE'], stored.id)
        expect(mockSelection?.selectedCompany).toEqual(stored)

        mockSelection?.setSelectedCompany(other)
        expect(picker.onPick.mock.calls).toEqual([[other.id]])
        expect(picker.closePopUp).toHaveBeenCalledTimes(1)
        expect(renderedPicker(['COMPANY_USE'], other.id, false).markup).toContain('Ny AS')
    })

    test('is kept by a click on it in the list, which only closes the pop-up', () => {
        const picker = renderedPicker(['COMPANY_USE'], stored.id)

        mockSelection?.setSelectedCompany(null)
        expect(picker.onPick).not.toHaveBeenCalled()
        expect(picker.closePopUp).toHaveBeenCalledTimes(1)
    })

    test('is kept or taken away, and not picked, by one who may not read the companies', () => {
        renderedPicker([], stored.id)
        expect(Array.from(mockButtons.keys())).toEqual(['Fjern'])
        expect(mockSelection).toBeNull()

        mockButtons = new Map()
        renderedPicker([], null)
        expect(Array.from(mockButtons.keys())).toEqual([])
    })
})

function renderedPicker(permissions: Permission[], picked: number | null, forget = true) {
    if (forget) mockLearned = []
    mockSession = { loading: false, session: testSession({ permissions }) }
    const onPick = jest.fn<(companyId: number | null) => void>()
    const closePopUp = jest.fn()
    const markup = renderToStaticMarkup(
        <PopUpContext.Provider value={{ show: jest.fn(), remove: closePopUp, keyOfCurrentNode: undefined, container: null }}>
            <CompanyPicker label="Bedrift" known={stored} picked={picked} onPick={onPick} />
        </PopUpContext.Provider>
    )
    return { markup, onPick, closePopUp }
}
