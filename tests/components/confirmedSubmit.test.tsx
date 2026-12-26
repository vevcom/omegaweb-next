import { manualNotificationChannelClientCapabilities } from '@/capabilities/notifications/channels/manual/clientCapabilities'
import { Session } from '@/auth/session/Session'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const mockSession = Session.fromJsObject({ user: null, permissions: ['NOTIFICATION_ADMIN', 'USERS_ADMIN'], memberships: [] })

// The session and the router are read from providers a page has, and what asks before a submit is its question alone,
// which is otherwise shown only once its button is pressed. What renders is imported after the mocks, since an
// import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => ({ loading: false, session: mockSession }) }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text }: { text?: string }) => <q>{text}</q>,
}))
const loading = Promise.all([
    import('@/components/Notifications/CreateNotificationForm'),
    import('@/app/(omegaweb)/admin/users/LinkFeideAccountSubmitters'),
    import('@/components/Form/Form'),
])

test('a notification asks before it is sent', async () => {
    const [{ default: CreateNotificationForm }] = await loading
    const markup = renderToStaticMarkup(<CreateNotificationForm
        capability={ClientCapabilities.under(manualNotificationChannelClientCapabilities, 'createNotification')}
        channelId={1}
        audience="requirements"
    />)

    expect(markup).toContain('<q>Er du sikker på at du vil sende varselet?')
})

test('a Feide login asks before it is moved, and names both users once they are typed', async () => {
    const [, { LinkFeideAccountSubmitter }, { Form }] = await loading
    const questionWith = (defaultValues?: { fromUsername: string, toUsername: string }) => renderToStaticMarkup(
        <Form.Form submitter={LinkFeideAccountSubmitter} submitButton={false} defaultValues={defaultValues} />
    )

    expect(questionWith()).toContain('til den gamle brukeren og slette duplikatbrukeren?')
    expect(questionWith({ fromUsername: 'kari2', toUsername: ' kari ' }))
        .toContain('til «kari» og slette brukeren «kari2»?')
})
