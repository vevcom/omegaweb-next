import { mountedInFakeDocument } from 'tests/fakeDocument'
import { AttendanceCountsProvider, useAttendanceCounts } from '@/components/Event/AttendanceCounts'
import AttendanceCountsPill from '@/components/Event/AttendanceCountsPill'
import { afterEach, beforeEach, expect, test } from '@jest/globals'
import type { EventAttendanceCounts } from '@/services/events/registration/types'

const read = { attended: 1, total: 9, attendedFromWaitingList: 0 }
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    page = await mountedInFakeDocument(<Counts read={read} />)
})

afterEach(async () => {
    await page.unmount()
})

test('a refresh of the page shows the counts it reads, also after a scan', async () => {
    await page.press('Scan')
    expect(page.text()).toContain('2 / 9')

    await page.render(<Counts read={{ ...read, attended: 3 }} />)
    expect(page.text()).toContain('3 / 9')
})

test('what a scan answered stays when the page reads nothing new', async () => {
    await page.press('Scan')
    await page.render(<Counts read={read} />)

    expect(page.text()).toContain('2 / 9')
})

function Counts({ read: initialCounts }: { read: EventAttendanceCounts }) {
    return <AttendanceCountsProvider initialCounts={initialCounts}>
        <AttendanceCountsPill />
        <Scan />
    </AttendanceCountsProvider>
}

function Scan() {
    const { counts, setCounts } = useAttendanceCounts()
    return <button type="button" onClick={() => setCounts({ ...counts, attended: counts.attended + 1 })}>Scan</button>
}
