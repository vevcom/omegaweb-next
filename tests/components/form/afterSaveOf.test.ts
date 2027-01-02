import { afterSaveOf } from '@/components/Form/useAfterSave'
import { appHref } from '@/lib/sites/href'
import { describe, expect, test } from '@jest/globals'
import type { AfterSave } from '@/components/Form/useAfterSave'

const path = '/committees/a/admin'
const goesHere = appHref(`${path}?tab=2`)
const goesElsewhere = appHref('/committees/b/admin')

const popUp = 'rename'
const soon = { popUp, afterMs: 2000 }
const onceRead = { popUp, afterMs: 60_000 }
const atOnce = { popUp, afterMs: 0 }
const here = { to: goesHere, leavesPage: false }
const elsewhere = { to: goesElsewhere, leavesPage: true }

type Asked = Partial<Parameters<typeof afterSaveOf>[0]>

const table: [string, Asked, AfterSave][] = [
    [
        'stays, in no pop-up', {},
        { refresh: 'AT_ONCE', closes: null, moves: null, takesInput: true },
    ],
    [
        'goes to the page it is on', { navigateTo: goesHere },
        { refresh: 'AT_ONCE', closes: null, moves: here, takesInput: true },
    ],
    [
        'closes its pop-up', { popUpToClose: popUp },
        { refresh: 'AS_POP_UP_CLOSES', closes: soon, moves: null, takesInput: false },
    ],
    [
        'closes its pop-up after a time of its own', { popUpToClose: popUp, popUpDelayMs: 60_000 },
        { refresh: 'AS_POP_UP_CLOSES', closes: onceRead, moves: null, takesInput: true },
    ],
    [
        'closes its pop-up after a time of its own of 0 ms', { popUpToClose: popUp, popUpDelayMs: 0 },
        { refresh: 'AS_POP_UP_CLOSES', closes: atOnce, moves: null, takesInput: true },
    ],
    [
        'would close its pop-up, of a form that is gone by then', { popUpToClose: popUp, formIsGone: true },
        { refresh: 'AT_ONCE', closes: null, moves: null, takesInput: false },
    ],
    [
        'closes its pop-up and goes to the page it is on', { popUpToClose: popUp, navigateTo: goesHere },
        { refresh: 'AS_POP_UP_CLOSES', closes: soon, moves: here, takesInput: false },
    ],
    [
        'goes to another page', { navigateTo: goesElsewhere },
        { refresh: 'WITH_THE_MOVE', closes: null, moves: elsewhere, takesInput: false },
    ],
    [
        'closes its pop-up and goes to another page', { popUpToClose: popUp, navigateTo: goesElsewhere },
        { refresh: 'WITH_THE_MOVE', closes: soon, moves: elsewhere, takesInput: false },
    ],
]

describe.each(table)('a save that %s', (_, asked, follows) => {
    const save = { popUpToClose: undefined, popUpDelayMs: undefined, formIsGone: false, navigateTo: null, path, ...asked }

    test('is followed by what its row says when its page is to be refreshed', () => {
        expect(afterSaveOf({ ...save, refreshOnSuccess: true })).toEqual(follows)
    })

    test('is followed by the same but the refresh when its page is not', () => {
        expect(afterSaveOf({ ...save, refreshOnSuccess: false })).toEqual({ ...follows, refresh: 'NEVER' })
    })
})
