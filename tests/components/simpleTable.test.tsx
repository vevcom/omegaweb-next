import { mountedInFakeDocument } from 'tests/fakeDocument'
import SimpleTable from '@/components/Table/SimpleTable'
import { expect, test } from '@jest/globals'

const emptyText = 'Ingen bookinger ennå.'

test('a table with no rows says so under its head, and one with rows does not', async () => {
    const empty = await mountedInFakeDocument(<SimpleTable header={['Navn', 'Antall']} body={[]} emptyText={emptyText} />)
    expect(empty.text()).toBe(`NavnAntall${emptyText}`)
    await empty.unmount()

    const filled = await mountedInFakeDocument(
        <SimpleTable header={['Navn', 'Antall']} body={[['Seng', 3]]} emptyText={emptyText} />
    )
    expect(filled.text()).toBe('NavnAntallSeng3')
    await filled.unmount()
})
