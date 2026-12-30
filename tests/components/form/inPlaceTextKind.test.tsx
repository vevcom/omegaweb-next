import { mountedInFakeDocument, textOf } from 'tests/fakeDocument'
import { inPlaceTextKind } from '@/components/Form/Kinds/InPlaceTextKind'
import { afterEach, expect, jest, test } from '@jest/globals'

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(async () => {
    await page.unmount()
    jest.restoreAllMocks()
})

test('the text typed in place stays when the field is rendered with another text, and React warns of nothing', async () => {
    const warned = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const set = jest.fn<(name: string | undefined) => void>()
    page = await mountedInFakeDocument(<Name name="Hytta" set={set} />)
    const [heading] = page.all('H1')

    Object.assign(heading, { textContent: 'Hytta vår' })
    await page.tell(page.labelled('DIV', 'Navn'), 'onInput')
    expect(set.mock.calls).toEqual([['Hytta vår']])

    await page.render(<Name name="Hytta vår" set={set} />)
    await page.render(<Name name="Omdøpt av en annen" set={set} />)
    expect(textOf(heading)).toBe('Hytta vår')
    expect(warned).not.toHaveBeenCalled()
})

function Name({ name, set }: { name: string, set: (name: string | undefined) => void }) {
    return <inPlaceTextKind.Component
        label="Navn"
        as="h1"
        field={{
            name: 'name',
            value: name,
            set,
            setReader: () => undefined,
            startFromReader: () => undefined,
            setShown: () => undefined,
            leave: () => undefined,
        }}
    />
}
