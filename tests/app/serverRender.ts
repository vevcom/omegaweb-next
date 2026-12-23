import { jest } from '@jest/globals'
import { createElement } from 'react'
import { AsyncLocalStorage } from 'async_hooks'
import type { ReactNode } from 'react'
import type { Session as NextAuthSession } from 'next-auth'

/**
 * What Next renders server components with: the React whose `cache` lives for one render, where the
 * React of the other tests remembers nothing. It lacks what client modules ask for as they load, which
 * the other React gives. A test imports this before what it tests, since the mocks must be in place
 * when the code under test is loaded.
 */
const serverReact = () => ({
    ...jest.requireActual<object>('react'),
    ...jest.requireActual<object>('next/dist/compiled/react/react.react-server.js'),
})
jest.mock('react', serverReact)
jest.mock('next/dist/compiled/react', serverReact)
jest.mock('react-dom', () => jest.requireActual('next/dist/compiled/react-dom/react-dom.react-server.js'))
// A client component, which a server render holds as a reference and does not run.
jest.mock('../../src/contexts/PageTitleSetter', () => ({ __esModule: true, default: () => null }))

const request = new AsyncLocalStorage<NextAuthSession | null>()

/** NextAuth's read of the session the request under way carries. */
export const readNextAuth = jest.fn(async () => {
    const session = request.getStore() ?? null
    await new Promise(resolve => setTimeout(resolve, 5))
    return session
})
jest.mock('next-auth', () => ({ getServerSession: () => readNextAuth() }))

/** Runs the callback as a request that carries the session. */
export function requestWith<Result>(session: NextAuthSession | null, callback: () => Result) {
    return request.run(session, callback)
}

type ServerRenderer = {
    renderToReadableStream: (
        model: ReactNode,
        clientManifest: object,
        options: { onError: (error: unknown) => void },
    ) => ReadableStream,
}
const { renderToReadableStream } = jest.requireActual<ServerRenderer>(
    'next/dist/compiled/react-server-dom-webpack/server.node'
)

/** One render of a request that carries the session, read to its end. It throws the first error of the render. */
export async function renderFor(session: NextAuthSession | null, model: ReactNode) {
    const errors: unknown[] = []
    await requestWith(session, () => {
        const stream = renderToReadableStream(model, {}, { onError: error => { errors.push(error) } })
        return new Response(stream).text()
    })
    if (errors.length) throw errors[0]
}

/** One render, for a visitor, of a component that asks as it renders. */
export function inRender(asks: () => Promise<unknown>) {
    return renderFor(null, createElement(async () => {
        await asks()
        return null
    }))
}
