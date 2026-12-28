'use client'
import FeedRow from './FeedRow'
import { Paging } from '@/components/Paging/Paging'
import { FeedPaging } from '@/contexts/paging/FeedPaging'
import { feedClientCapabilities } from '@/capabilities/notifications/feed/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useSiteRouter from '@/hooks/useSiteRouter'
import { useCallback, useEffect, useRef } from 'react'

type PropTypes = {
    userId: number,
    archived: boolean,
}

// Rows come into view several at a time, and are marked as seen by one call.
const gatherShownForMs = 300

export default function FeedList({ userId, archived }: PropTypes) {
    const markShown = useMarkShown(userId)
    const onArchived = useRefreshOnLeave()

    return (
        <Paging.EndlessScroll
            paging={FeedPaging}
            renderer={item => (
                <FeedRow
                    key={item.notificationId}
                    item={item}
                    markShown={markShown}
                    archivableBy={archived ? null : userId}
                    onArchived={onArchived}
                />
            )}
            wrapper={rows => <ul className="list-none p-0 m-0 divide-y divide-base-content/20">{rows}</ul>}
        />
    )
}

/**
 * What says that an item was archived. The page is then refreshed once the list is left, which empties the router's
 * cache, so that back does not bring the lists as they were. A refresh at once would start the list over, so it is only
 * done for an item whose archiving is answered after the list was left.
 */
function useRefreshOnLeave() {
    const { refresh } = useSiteRouter()
    const isOwed = useRef(false)
    const isLeft = useRef(false)
    useEffect(() => {
        isLeft.current = false
        return () => {
            isLeft.current = true
            if (isOwed.current) refresh()
        }
    }, [refresh])
    return useCallback(() => {
        isOwed.current = true
        if (isLeft.current) refresh()
    }, [refresh])
}

/** What marks an item as seen, or undefined while the session loads. */
function useMarkShown(userId: number) {
    const { authorized, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(feedClientCapabilities, 'markAsSeen'),
        { authorizerData: { userId } },
    ))
    const shown = useRef<number[]>([])

    const markShown = useCallback((notificationId: number) => {
        shown.current.push(notificationId)
        if (shown.current.length > 1) return
        setTimeout(() => {
            void run({ params: { userId }, data: { notificationIds: shown.current.splice(0) } })
        }, gatherShownForMs)
    }, [run, userId])

    return authorized ? markShown : undefined
}
