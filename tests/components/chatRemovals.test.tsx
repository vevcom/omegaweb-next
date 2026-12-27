import { testSession } from 'tests/utils'
import { chatSpaceAuthorizerData } from '@/components/Chat/SpaceAdmin/chatSpaceAuthorizerData'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const kari = { id: 2, username: 'kari', firstname: 'Kari', lastname: 'Nordmann' }
const mockSession: AnySession = testSession({ permissions: ['MANUAL_CHAT_SPACE_ADMIN'] })

// What a page's providers give is given by mocks, what asks before a submit is its question and its button, and the
// pop-up that adds admins, which this does not hold, renders nothing. What is rendered is imported after the mocks,
// since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined, push: () => undefined }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/Chat/SpaceAdmin/AddUsersPopUp', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loading = Promise.all([
    import('@/app/(omegaweb)/admin/chat-spaces/[spaceId]/SpaceAdmins'),
    import('@/components/Chat/SpaceAdmin/PrivateRoomMembers'),
    import('@/capabilities/manualChat/clientCapabilities'),
])

test('taking an admin off a chat space asks first', async () => {
    const [{ default: SpaceAdmins }] = await loading
    const markup = renderToStaticMarkup(<SpaceAdmins spaceId={1} admins={[kari]} />)

    expect(markup).toMatch(/<button[^>]*type="button"[^>]*>Fjern</)
    expect(markup).toContain('<q>Fjerne Kari Nordmann fra dem som styrer chatområdet?</q>')
})

test('taking a member out of a private room asks first', async () => {
    const [, { default: PrivateRoomMembers }, { manualChatSpaceClientCapabilities }] = await loading
    const markup = renderToStaticMarkup(<PrivateRoomMembers
        capabilities={ClientCapabilities.bind(
            ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'),
            { authorizerData: chatSpaceAuthorizerData({ adminUserIds: [] }) },
        )}
        spaceId={1}
        room={{ id: 3, name: 'styrerommet', isPrivate: true, onHomeserver: true, pickedMembers: [kari] }}
        spaceMembers={[{ ...kari, onHomeserver: true }]}
    />)

    expect(markup).toMatch(/<button[^>]*type="button"[^>]*>Fjern</)
    expect(markup).toContain('<q>Fjerne Kari Nordmann fra rommet styrerommet?</q>')
})
