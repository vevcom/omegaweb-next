'use client'
import ArchiveFeedItemForm from './ArchiveFeedItemForm'
import DateDisplay from '@/components/DateDisplay/DateDisplay'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import { useState } from 'react'
import { useInView } from 'react-intersection-observer'
import type { FeedItemFiltered } from '@/services/notifications/feed/types'

type PropTypes = {
    item: FeedItemFiltered,
    markShown: ((notificationId: number) => void) | undefined,
    /** The user whose feed it is in, or null once it is archived. */
    archivableBy: number | null,
    onArchived: () => void,
}

export default function FeedRow({
    item: { notificationId, seenAt, notification },
    markShown,
    archivableBy,
    onArchived,
}: PropTypes) {
    const [archivedNow, setArchivedNow] = useState(false)
    const isNew = seenAt === null
    const { ref } = useInView({
        triggerOnce: true,
        skip: !isNew || !markShown,
        onChange: inView => {
            if (inView) markShown?.(notificationId)
        },
    })

    if (archivedNow) return null
    return (
        <li ref={ref} className="py-4 flex flex-col gap-1">
            <h3 className="m-0 text-m wrap-anywhere">
                {isNew && <span className="mr-2 text-s text-success">Ny</span>}
                {notification.url
                    ? <SiteLink href={hrefOf(notification.url)}>{notification.title}</SiteLink>
                    : notification.title}
            </h3>
            <span className="text-s text-base-content/80">
                {notification.channel.name} · <DateDisplay date={notification.createdAt} includeSeconds={false} />
            </span>
            <p className="m-0 whitespace-pre-line wrap-anywhere">{notification.message}</p>
            {archivableBy !== null && (
                <ArchiveFeedItemForm
                    userId={archivableBy}
                    notificationId={notificationId}
                    title={notification.title}
                    onArchived={() => {
                        setArchivedNow(true)
                        onArchived()
                    }}
                />
            )}
        </li>
    )
}
