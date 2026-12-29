import { FoldedEventSection } from './EventSection'
import NotificationSubscriptionTree from '@/components/Notifications/NotificationSubscriptionTree'
import { isOn } from '@/components/Notifications/subChannelsMark'
import type { ComponentProps } from 'react'

/** The user's notifications about an event: whether they get any at all, and folded under it what they have chosen. */
export default function EventNotifications(tree: ComponentProps<typeof NotificationSubscriptionTree>) {
    return <FoldedEventSection
        title="Varslinger"
        state={tree.subscriptions.some(({ methods }) => isOn(methods)) ? 'På' : 'Av'}
    >
        <NotificationSubscriptionTree {...tree} />
    </FoldedEventSection>
}
