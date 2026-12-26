import { beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as ButtonModule from '@/components/UI/Button'
import type { ReactNode } from 'react'

type Pressable = { onClick: () => void, children: ReactNode }

const mockRefresh = jest.fn()
let mockPending = false
let mockButton: Pressable | undefined

// A render on the server has no transition and no element to press, so `useTransition` is given that is pending from
// when it is started, and the button hands over its props as it is rendered. What is tested is imported after the mocks.
jest.mock('react', () => ({
    ...jest.requireActual<object>('react'),
    useTransition: () => [mockPending, (tryAgain: () => void) => {
        mockPending = true
        tryAgain()
    }],
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ refresh: mockRefresh }) }))
jest.mock('../../src/app/_components/UI/Button', () => {
    const { default: Button } = jest.requireActual<typeof ButtonModule>('../../src/app/_components/UI/Button')
    return {
        __esModule: true,
        default: (props: Pressable) => {
            mockButton = props
            return <Button {...props} />
        },
    }
})
const loading = import('@/components/Suspendful/SuspendfulBoundary')
let SuspendfulRefresh: Awaited<typeof loading>['SuspendfulRefresh']

beforeAll(async () => {
    SuspendfulRefresh = (await loading).SuspendfulRefresh
})

beforeEach(() => {
    mockPending = false
    mockRefresh.mockClear()
})

test('"Prøv igjen" says it is working and is not disabled meanwhile, which would lose the focus', () => {
    expect(rendered()).toContain('aria-disabled="false"')

    press()

    expect(rendered()).toContain('Prøver igjen...')
    expect(rendered()).toContain('aria-disabled="true"')
    expect(rendered()).not.toContain(' disabled=')
})

test('"Prøv igjen" pressed again while it works tries nothing again', () => {
    rendered()
    press()
    rendered()
    press()

    expect(mockRefresh).toHaveBeenCalledTimes(1)
})

function rendered() {
    return renderToStaticMarkup(<SuspendfulRefresh />)
}

function press() {
    mockButton?.onClick()
}
