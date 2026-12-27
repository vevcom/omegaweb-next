import { testSession } from 'tests/utils'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { EventAccess } from '@/services/events/types'

const access: EventAccess = {
    published: true,
    canBeViewedBy: 'ALL',
    adminVisibility: { requirements: [] },
    creatorId: null,
    quotaVisibilities: [],
    companyId: null,
}
const mockSession: AnySession = testSession({ permissions: ['EVENT_ADMIN'] })

// What a page's providers give is given by mocks, and what asks before a submit is its question and its button. The
// toggle is imported after the mocks, since an import at the top is run before them.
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
const loading = import('@/components/Event/ManuallyPaidToggle')

test('taking back that a registration is paid asks first, and marking it paid does not', async () => {
    const paid = await toggleOf(true)
    expect(paid).toMatch(/<button[^>]*type="button"[^>]*>Fjern betalt</)
    expect(paid).toContain('<q>Er du sikker på at påmeldingen til Kari Nordmann ikke lenger skal være markert som betalt? '
        + 'Den regnes da som ubetalt.</q>')

    expect(await toggleOf(false)).toMatch(/<button[^>]*type="submit"[^>]*>Marker betalt</)
})

async function toggleOf(manuallyPaid: boolean) {
    const { default: ManuallyPaidToggle } = await loading
    return renderToStaticMarkup(<ManuallyPaidToggle
        registrationId={1}
        manuallyPaid={manuallyPaid}
        registrantName="Kari Nordmann"
        access={access}
    />)
}
