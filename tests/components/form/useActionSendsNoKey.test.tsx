import { capabilities } from './overOnceSavedFixtures'
import { Session } from '@/auth/session/Session'
import { SessionProvider } from '@/auth/session/useSession'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

const guarded = ClientCapabilities.under(ClientCapabilities.from(capabilities), 'guarded')

test('useAction sends the data alone, also of an entry guarded against retries, which the compiler refuses it', async () => {
    const action = jest.spyOn(capabilities.guarded, 'action')
        .mockResolvedValue({ success: true, data: { name: 'Kari' } })
    const runs: ((input: { data: { name: string } }) => Promise<unknown>)[] = []
    const Caller = () => {
        // @ts-expect-error A guarded act is a submit's.
        const { run } = useAction(guarded)
        runs.push(run)
        return null
    }
    renderToStaticMarkup(
        <SessionProvider nextAuthSession={null} serverSession={Session.empty().toJsObject()}><Caller /></SessionProvider>
    )

    await runs[0]({ data: { name: 'Kari' } })
    expect(action.mock.calls).toEqual([[{ data: { name: 'Kari' } }]])
})
