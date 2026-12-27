import { testSession } from 'tests/utils'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

const mockSession = testSession({ permissions: ['EVENT_ADMIN'] })

// What a page's providers give is given by mocks, and what asks before a submit is its question and its button. The
// form is imported after the mocks, since an import at the top is run before them.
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
const loading = import('@/components/Event/EventPublishing')

test('unpublishing an event asks first, and publishing it does not', async () => {
    const published = await publishingOf({ published: true })
    expect(published).toMatch(/<button[^>]*type="button"[^>]*>Avpubliser</)
    expect(published).toContain('synlig for de som kan administrere det. De påmeldte er fortsatt påmeldt')

    const draft = await publishingOf({ published: false })
    expect(draft).toMatch(/<button[^>]*type="submit"[^>]*>Publiser</)
    expect(draft).not.toContain('avpublisere')
})

test('the question says that the users of the event\'s company still see it', async () => {
    expect(await publishingOf({ published: true, companyId: 1 }))
        .toContain('synlig for de som kan administrere det og bedriftens brukere. ')
})

async function publishingOf({ published, companyId = null }: { published: boolean, companyId?: number | null }) {
    const { default: EventPublishing } = await loading
    return renderToStaticMarkup(<EventPublishing
        event={{ id: 1, published }}
        access={{
            published,
            companyId,
            canBeViewedBy: 'ALL',
            adminVisibility: { requirements: [] },
            creatorId: null,
            quotaVisibilities: [],
        }}
        config={omegaEventPages}
        problems={[]}
    />)
}
