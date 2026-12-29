import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { expect, jest, test } from '@jest/globals'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

jest.mock('../../src/app/_components/Notifications/NotificationSubscriptionTree', () => ({
    __esModule: true,
    default: () => <p>Kanalene</p>,
}))
const loadingCard = import('@/components/Event/EventNotifications')

const off = allNotificationMethodsOff

test.each<[string, NotificationMethodGeneral[], string]>([
    ['every method of every channel is off', [off, off, off], 'VarslingerAv'],
    ['one method of a channel under the event\'s own is on', [off, { ...off, feed: true }, off], 'VarslingerPå'],
])('the card is closed at first, and says it when %s', async (_, methodsOfChannels, line) => {
    const { default: EventNotifications } = await loadingCard
    const page = await mountedInFakeDocument(<EventNotifications
        userId={1}
        channels={[]}
        subscriptions={methodsOfChannels.map((methods, channelId) => ({
            channelId,
            methods,
            explicit: true,
            hasAccess: true,
        }))}
    />)
    expect(propsOf(page.all('DETAILS')[0]).open).toBeUndefined()
    expect(textOf(page.all('SUMMARY')[0])).toBe(line)
    await page.unmount()
})
