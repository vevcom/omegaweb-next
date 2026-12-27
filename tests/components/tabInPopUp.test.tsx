import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { useState } from 'react'
import type { ReactNode } from 'react'

const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// The router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = Promise.all([
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
    import('@/components/UI/ConfirmedSubmit'),
])
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let mounted: (content: ReactNode) => ReactNode
let nested: ReactNode
let question: ReactNode

beforeEach(async () => {
    const [{ default: PopUpProvider }, { default: PopUp }, { default: ConfirmedSubmit }] = await loading
    mounted = content => <PopUpProvider>
        <button>Foran</button>
        <PopUp popUpKey="outer" showButtonContent="Åpne">{content}</PopUp>
        <button>Bak</button>
    </PopUpProvider>
    nested = <PopUpProvider>
        <button>Ytre</button>
        <PopUp popUpKey="inner" showButtonContent="Åpne indre"><button>Indre</button></PopUp>
    </PopUpProvider>
    question = <PopUpProvider>
        <ConfirmedSubmit
            text="Sikker?"
            success={false}
            askingButton={asking => <button {...asking}>Slett</button>}
        />
        <button>Bak</button>
    </PopUpProvider>
})

afterEach(() => page.unmount())

test('Tab goes round in a pop-up, past what is disabled and through what has come since it opened', async () => {
    await open(<Growing />)
    expect(await met(3)).toEqual(['Vis flere', 'Lukk', 'Vis flere'])
    expect(await met(2, { shift: true })).toEqual(['Lukk', 'Vis flere'])

    await page.press('Vis flere')
    expect(await met(3)).toEqual(['Ny', 'Lukk', 'Vis flere'])
    expect(await met(2, { shift: true })).toEqual(['Lukk', 'Ny'])
})

test('Tab stays on the cross of a pop-up with no other control', async () => {
    await open(<p>Bare tekst</p>)

    expect(await met(2)).toEqual(['Lukk', 'Lukk'])
    expect(await met(2, { shift: true })).toEqual(['Lukk', 'Lukk'])
})

test('Tab goes round in the inner of two pop-ups, and in the outer once the inner is closed', async () => {
    await open(nested)
    await page.press('Åpne indre')
    expect(await met(3)).toEqual(['Indre', 'Lukk', 'Indre'])
    expect(await met(3, { shift: true })).toEqual(['Lukk', 'Indre', 'Lukk'])

    await page.releaseKeyIn(page.focused(), 'Escape')
    expect(focusedLabel()).toBe('Åpne indre')
    expect(await met(3)).toEqual(['Lukk', 'Ytre', 'Åpne indre'])
})

test('Tab goes round in a question that covers the page', async () => {
    page = await mountedInFakeDocument(question)
    await page.press('Slett')

    expect(await met(4)).toEqual(['Nei', 'Ja', 'Lukk', 'Nei'])
    expect(await met(3, { shift: true })).toEqual(['Lukk', 'Ja', 'Nei'])
})

function Growing() {
    const [grown, setGrown] = useState(false)
    return <>
        <button onClick={() => setGrown(true)}>Vis flere</button>
        {grown && <button>Ny</button>}
        <button disabled>Lagre</button>
    </>
}

async function open(content: ReactNode) {
    page = await mountedInFakeDocument(mounted(content))
    await page.press('Åpne')
    expect(focusedLabel()).toBe('Lukk')
}

/** What has the focus after each of some presses of Tab. */
async function met(presses: number, { shift }: { shift?: boolean } = {}) {
    const labels: string[] = []
    while (labels.length < presses) {
        await page.pressTab({ shift })
        labels.push(focusedLabel())
    }
    return labels
}

function focusedLabel() {
    const focused = page.focused()
    const { 'aria-label': label } = propsOf(focused)
    return typeof label === 'string' ? label : textOf(focused)
}
