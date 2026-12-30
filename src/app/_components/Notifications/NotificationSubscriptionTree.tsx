'use client'
import UpdateNotificationSubscription from './UpdateNotificationSubscription'
import { treeConnectorClassName } from './constants'
import { subChannelsMark } from './subChannelsMark'
import { countChildren } from '@/services/notifications/channels/subservice/helpers'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { useId, useState } from 'react'
import type { SubscribableChannel } from './UpdateNotificationSubscription'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { ResolvedSubscription } from '@/services/notifications/subscription/types'

type TreeChannel = SubscribableChannel & Pick<ExpandedNotificationChannel, 'parentId' | '_count'>

type TreeProps = {
    userId: number,
    channels: TreeChannel[],
    subscriptions: ResolvedSubscription[],
    /** Whether the tree has a whole page, and so room to start with the channels right under its top seen. */
    wholePage?: boolean,
}

/**
 * The user's subscriptions to the channels given, as the tree their parents make. A channel whose
 * parent is not among them, or is itself, tops a tree. Each row saves on its own, for the channel
 * or for everything under it too, which includes channels the tree does not show: those are marked.
 * The channels under a row are folded until its arrow is pressed, whatever the row itself is set to, except under the
 * top of a tree with a whole page, which starts open.
 */
export default function NotificationSubscriptionTree(tree: TreeProps) {
    const ids = new Set(tree.channels.map(channel => channel.id))
    return <div className="flex flex-col">
        {tree.channels
            .filter(channel => channel.parentId === channel.id || !ids.has(channel.parentId))
            .map(channel => <Branch key={channel.id} tree={tree} channel={channel} depth={0} />)}
    </div>
}

function Branch({ tree, channel, depth }: { tree: TreeProps, channel: TreeChannel, depth: number }) {
    const [open, setOpen] = useState(depth === 0 && Boolean(tree.wholePage))
    const subChannelsId = useId()
    const subscriptionTo = ({ id }: TreeChannel) => tree.subscriptions.find(({ channelId }) => channelId === id)
    const subscription = subscriptionTo(channel)
    const shown = childrenOf(tree.channels, channel)
    const hidden = countChildren(channel) - shown.length
    const hasChildren = countChildren(channel) > 0

    return <div className="flex flex-col">
        <div className="border-b border-base-300">
            <UpdateNotificationSubscription
                userId={tree.userId}
                channel={channel}
                subscription={subscription}
                inherited={!subscription?.explicit && channel.parentId !== channel.id}
                hasChildren={hasChildren}
                depth={depth}
                fold={hasChildren ? {
                    open,
                    toggle: () => setOpen(!open),
                    subChannelsId,
                    // The channels that are not shown are not known here, so the mark speaks of those shown alone.
                    mark: subChannelsMark(
                        subscription?.methods ?? allNotificationMethodsOff,
                        descendantsOf(tree.channels, channel).map(descendant => ({
                            availableMethods: descendant.availableMethods,
                            subscription: subscriptionTo(descendant),
                        })),
                    ),
                } : undefined}
            />
        </div>
        {open && hasChildren && (
            <div
                id={subChannelsId}
                className="flex flex-col ml-6 pl-6 border-l-[3px] border-base-content/40 rounded-bl-inner"
            >
                {shown.map(child => <Branch key={child.id} tree={tree} channel={child} depth={depth + 1} />)}
                {hidden > 0 && (
                    <p className="m-0 py-3 text-s text-base-content/80">
                        <span className={treeConnectorClassName} aria-hidden="true" />
                        … {hidden} {hidden === 1 ? 'kanal' : 'kanaler'} til, som ikke vises her
                    </p>
                )}
            </div>
        )}
    </div>
}

function childrenOf(channels: TreeChannel[], { id }: TreeChannel) {
    return channels.filter(candidate => candidate.parentId === id && candidate.id !== id)
}

function descendantsOf(channels: TreeChannel[], channel: TreeChannel): TreeChannel[] {
    return childrenOf(channels, channel).flatMap(child => [child, ...descendantsOf(channels, child)])
}
