import { testSession } from 'tests/utils'
import { omegaMailServerPages } from '@/app/(omegaweb)/admin/mail/config'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type { MailFlowObject } from '@/services/mail/types'

const list = {
    id: 1,
    name: 'styret',
    description: '',
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ownerVisibilityId: 1,
    owned: false,
}
const external = { id: 2, address: 'kari@example.com', description: '' }
const nothing: MailFlowObject = { alias: [], mailingList: [], group: [], user: [], mailaddressExternal: [] }
const focused = { direct: false, via: [] }
const connected = { direct: true, via: [] }
const mockSession: AnySession = testSession({ permissions: ['MAILSERVER_ADMIN'] })

// What a page's providers give is given by mocks, and what asks before a submit is its question and its button. The
// graphic is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loading = import('@/pageKits/mailServer/components/MailFlow')

test('the cross of an address on a list asks before the address is taken off', async () => {
    const markup = await flowOf('mailingList', list.id, {
        ...nothing,
        mailingList: [{ ...list, ...focused }],
        mailaddressExternal: [{ ...external, ...connected }],
    })

    expect(markup).toMatch(/<button[^>]*aria-label="Fjern kari@example.com"[^>]*type="button"/)
    expect(markup).toContain('<q>Er du sikker på at du vil fjerne koblingen til kari@example.com? '
        + 'E-post sendes ikke lenger den veien.</q>')
})

test('the cross of a list on the page of an address asks too', async () => {
    const markup = await flowOf('mailaddressExternal', external.id, {
        ...nothing,
        mailingList: [{ ...list, ...connected }],
        mailaddressExternal: [{ ...external, ...focused }],
    })

    expect(markup).toContain('<q>Er du sikker på at du vil fjerne koblingen til styret? '
        + 'E-post sendes ikke lenger den veien.</q>')
})

async function flowOf(filter: 'mailingList' | 'mailaddressExternal', id: number, data: MailFlowObject) {
    const { default: MailFlow } = await loading
    return renderToStaticMarkup(<MailFlow
        config={omegaMailServerPages}
        filter={filter}
        id={id}
        data={data}
        owners={{ requirements: [] }}
    />)
}
