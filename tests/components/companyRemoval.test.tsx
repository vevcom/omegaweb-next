import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const mockSession: AnySession = testSession({ permissions: ['COMPANY_ADMIN'] })

// What a page's providers give is given by mocks, and what asks before a submit is its question and its button. The
// settings are imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loading = import('@/components/Company/CompanySettings')

test('the question before a company is deleted says that those who log in for it are deleted too', async () => {
    const { default: CompanySettings } = await loading
    const markup = renderToStaticMarkup(<CompanySettings company={{
        id: 7,
        name: 'Slettbar AS',
        description: '',
        website: null,
        sponsorTier: 'NONE',
        logoImageId: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
    }} />)

    expect(markup).toMatch(/<button[^>]*type="button"[^>]*>Slett</)
    expect(markup).toContain('<q>Er du sikker på at du vil slette denne bedriften? '
        + 'Brukerne som logger inn for den, slettes også.</q>')
})
