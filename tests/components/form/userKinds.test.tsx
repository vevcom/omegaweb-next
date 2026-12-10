import { createFormStore } from '@/components/Form/Declared/formStore'
import { checkValues } from '@/components/Form/Declared/checkValues'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { createContext } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type { UserName, UserPickerProps } from '@/components/User/UserList/UserPicker'
import type React from 'react'

type HandedPicker = UserPickerProps & {
    selected: readonly number[],
    onToggle: (user: UserName) => void,
    onRemove: (userId: number) => void,
}

let mockPicker: HandedPicker | undefined

// A render on the server runs no effect, and a field mounts and the users kind writes in one, so each effect is run
// as it is rendered. The picker reads users through the server, so it is replaced by one that hands over its props.
// The kinds are imported after the mocks, since an import at the top is run before them.
jest.mock('react', () => ({
    ...jest.requireActual<typeof React>('react'),
    useEffect: (effect: () => void) => {
        effect()
    },
    useLayoutEffect: (effect: () => void) => {
        effect()
    },
}))
jest.mock('../../../src/app/_components/User/UserList/UserPicker', () => ({
    __esModule: true,
    default: (props: HandedPicker) => {
        mockPicker = props
        return null
    },
}))
const loading = Promise.all([import('@/components/Form/Declared/Field'), import('@/components/Form/Declared/Kinds/kinds')])
const OwnStoreContext = createContext<FormStore | null>(null)
let Field: ReturnType<typeof makeFieldOf>

beforeAll(async () => {
    Field = makeFieldOf(await loading)
})

beforeEach(() => {
    mockPicker = undefined
})

const user = (id: number) => ({ id, firstname: 'Bruker', lastname: String(id) })
const nothingRefused = () => []

describe('the users kind', () => {
    test('hands the picker the ids it holds from lowest to highest, and the users it is told the names of', () => {
        const known = [user(5)]
        const store = createFormStore(nothingRefused, { userIds: [5, 2] })
        renderUsers(store, known)

        expect(mockPicker?.selected).toEqual([2, 5])
        expect(mockPicker?.known).toBe(known)
    })

    test('starts from the set it is given in whatever order, with nothing unsaved', () => {
        const store = createFormStore(nothingRefused, { userIds: [5, 2] })
        renderUsers(store)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ userIds: [2, 5] })
    })

    test('writes a pick and a removal, and counts a set picked back to what it started from as no change', () => {
        const store = createFormStore(nothingRefused, { userIds: [5, 2] })
        const pick = (id: number) => {
            renderUsers(store)
            mockPicker?.onToggle(user(id))
        }

        pick(5)
        expect(store.value('userIds')).toEqual([2])
        expect(store.unsaved()).toBe(true)
        pick(5)
        expect(store.value('userIds')).toEqual([2, 5])
        expect(store.unsaved()).toBe(false)

        pick(3)
        expect(store.value('userIds')).toEqual([2, 3, 5])
        renderUsers(store)
        mockPicker?.onRemove(3)
        expect(store.value('userIds')).toEqual([2, 5])
        expect(store.unsaved()).toBe(false)
    })

    test('leaves the field at each pick, so a form that saves itself saves it at once', () => {
        const save = jest.fn(() => Promise.resolve([]))
        const store = createFormStore(nothingRefused, { userIds: [] }, { delayMs: 1000, save })
        renderUsers(store)
        mockPicker?.onToggle(user(7))

        expect(save.mock.calls).toEqual([[{ userIds: [7] }]])
    })
})

describe('the user kind', () => {
    test('hands the picker the one it holds, and none while it holds no id', () => {
        renderUser(createFormStore(nothingRefused, { userId: 4 }))
        expect(mockPicker?.selected).toEqual([4])

        renderUser(createFormStore(nothingRefused))
        expect(mockPicker?.selected).toEqual([])
    })

    test('writes the user picked, and nothing when that user is picked again or removed', () => {
        const store = createFormStore(nothingRefused)
        renderUser(store)
        mockPicker?.onToggle(user(4))
        expect(store.value('userId')).toBe(4)

        renderUser(store)
        mockPicker?.onToggle(user(6))
        expect(store.value('userId')).toBe(6)

        renderUser(store)
        mockPicker?.onToggle(user(6))
        expect(store.value('userId')).toBeUndefined()

        store.setValue('userId', 6)
        renderUser(store)
        mockPicker?.onRemove(6)
        expect(store.value('userId')).toBeUndefined()
    })

    test('with none picked, refuses a form whose schema requires the user', () => {
        const store = createFormStore(values => checkValues(z.object({ userId: z.number() }), values))
        renderUser(store)

        expect(store.startSubmit()).toBeUndefined()
    })
})

function renderUsers(store: FormStore, known?: UserName[]) {
    renderToStaticMarkup(<OwnStoreContext.Provider value={store}>
        <Field kind="users" name="userIds" label="Medlemmer" known={known} />
    </OwnStoreContext.Provider>)
}

function renderUser(store: FormStore) {
    renderToStaticMarkup(<OwnStoreContext.Provider value={store}>
        <Field kind="user" name="userId" label="Medlem" />
    </OwnStoreContext.Provider>)
}

function makeFieldOf([{ makeField }, { kinds }]: Awaited<typeof loading>) {
    return makeField(OwnStoreContext, kinds)
}
