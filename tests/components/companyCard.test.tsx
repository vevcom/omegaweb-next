import { DomainContext } from '@/lib/sites/context'
import CompanySelectionProvider from '@/contexts/CompanySelection'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CompanyExpanded } from '@/services/careers/companies/types'

// The domain is read from a provider a page has. The card is imported after the mock.
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('contactor.no', '/'),
}))
const loading = import('@/components/Company/Company')

const company: CompanyExpanded = {
    id: 7,
    name: 'Velgbar AS',
    description: 'Lager broer.',
    website: null,
    sponsorTier: 'MAIN',
    logoImageId: null,
    logoImage: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
}

test('the name of a company links to its page, but not on a card to pick', async () => {
    const { default: Company } = await loading

    expect(renderToStaticMarkup(<Company company={company} disableEdit />)).toContain('>Velgbar AS</a>')
    const toPick = await cardToPick()
    expect(toPick).toContain('<h2>Velgbar AS</h2>')
    expect(toPick).not.toContain('<a ')
})

test('nothing on a card to pick lies above the button that picks it', async () => {
    const [before, button, after] = (await cardToPick()).split(/(<button[^>]*>)/)

    expect(layersIn(before)).not.toEqual([])
    expect(Math.max(...layersIn(before))).toBeLessThanOrEqual(layerOf(button))
    expect(Math.max(0, ...layersIn(after))).toBeLessThan(layerOf(button))
})

test('a card to pick shows the keyboard focus of the button that picks it, which is itself unseen', async () => {
    const markup = await cardToPick()

    expect(markup).toMatch(/^<div class="[^"]*has-\[&gt;button:focus-visible\]:outline-2/)
    // The card looks for the button among its own children.
    expect(markup).toMatch(/<button[^>]*aria-label="Velg Velgbar AS"[^>]*><\/button><div[^>]*><svg.*<\/svg><\/div><\/div>$/)
})

async function cardToPick() {
    const { default: Company } = await loading
    return renderToStaticMarkup(
        <CompanySelectionProvider company={null}><Company company={company} disableEdit /></CompanySelectionProvider>
    )
}

/** What is given no layer lies on layer 0, and of two on the same layer the later one is on top. */
function layerOf(markup: string) {
    return layersIn(markup)[0] ?? 0
}

function layersIn(markup: string) {
    return Array.from(markup.matchAll(/[\s"]z-(\d+)(?=[\s"])/g), ([, layer]) => Number(layer))
}
