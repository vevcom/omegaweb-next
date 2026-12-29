import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import NotificationMethodSelector from '@/components/NotificationMethodSelector/NotificationMethodSelector'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

const methods = { email: true, emailWeekly: false, push: true, feed: false }

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(async () => {
    await page.unmount()
})

describe('the checkboxes of the notification methods', () => {
    test('show each method by its name, and a tick gives all of them with that one changed', async () => {
        const onChange = jest.fn((given: NotificationMethodGeneral) => given)
        page = await mountedInFakeDocument(<NotificationMethodSelector methods={methods} onChange={onChange} />)

        expect(shown()).toEqual([
            ['E-post', true, false],
            ['Ukentlig e-post', false, false],
            ['Push-varsel', true, false],
            ['Feed', false, false],
        ])

        await page.tick(page.all('INPUT')[1], true)
        await page.tick(page.all('INPUT')[2], false)
        expect(onChange.mock.calls).toEqual([[{ ...methods, emailWeekly: true }], [{ ...methods, push: false }]])
    })

    test('show a method that cannot be edited as off, and disabled', async () => {
        const editable = { email: true, emailWeekly: true, push: false, feed: false }
        page = await mountedInFakeDocument(
            <NotificationMethodSelector methods={methods} editable={editable} onChange={() => undefined} />
        )

        expect(shown()).toEqual([
            ['E-post', true, false],
            ['Ukentlig e-post', false, false],
            ['Push-varsel', false, true],
            ['Feed', false, true],
        ])
    })
})

/** The name of each checkbox, whether it is ticked and whether it is disabled. */
function shown() {
    const names = page.all('LABEL').map(textOf)
    return page.all('INPUT').map(propsOf).map(({ checked, disabled }, index) => [names[index], checked, disabled])
}
