import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import EditModeSwitch from '@/components/EditModeSwitch/EditModeSwitch'
import EditModeProvider, { EditModeContext } from '@/contexts/EditMode'
import { afterEach, beforeEach, expect, test } from '@jest/globals'
import { act, useContext, useEffect } from 'react'

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    page = await mountedInFakeDocument(<EditModeProvider><SomethingToEdit /><EditModeSwitch /></EditModeProvider>)
})

afterEach(() => page.unmount())

test('the switch of edit mode has a name, is within reach of the keyboard and turns edit mode on and off', async () => {
    const editModeBox = () => propsOf(page.labelled('INPUT', 'Redigeringsmodus'))
    // What is not displayed takes no focus.
    expect(String(editModeBox().className).split(' ')).not.toContain('hidden')
    expect(editModeBox()).toMatchObject({ type: 'checkbox', checked: false })

    for (const checked of [true, false]) {
        const { onChange } = editModeBox()
        if (!isHandler(onChange)) throw new Error('The switch hears no change.')
        await act(() => Promise.resolve(onChange({ target: { checked } })))
        expect(editModeBox().checked).toBe(checked)
        expect(page.text()).toBe(checked ? 'Redigerer' : 'Leser')
    }
})

function isHandler(value: unknown): value is (event: unknown) => unknown {
    return typeof value === 'function'
}

function SomethingToEdit() {
    const context = useContext(EditModeContext)
    const add = context?.addEditableContent
    useEffect(() => add?.('something'), [add])
    return context?.editMode ? 'Redigerer' : 'Leser'
}
