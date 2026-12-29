import { jest } from '@jest/globals'
import type { ComponentProps } from 'react'
import type ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'

/**
 * What asks before a submit is its button and its question at once. The question is otherwise shown only once the button is
 * pressed. A test imports this before what it tests, as it does `requestHeaders`.
 */
jest.mock('../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: ComponentProps<typeof ConfirmedSubmit>) => <>
        {askingButton({ type: 'button', ref: null, onClick: () => undefined, 'data-confirms-submit': true })}
        <q>{text}</q>
    </>,
}))
