'use client'
import Date from '@/components/Date/Date'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import { useInView } from 'react-intersection-observer'
import type { FeedItemFiltered } from '@/services/notifications/feed/types'

type PropTypes = {
    item: FeedItemFiltered,
    markShown: ((notificationId: number) => void) | undefined,
}

export default function FeedRow({ item: { notificationId, seenAt, notification }, markShown }: PropTypes) {
    const isNew = seenAt === null
    const { ref } = useInView({
        triggerOnce: true,
        skip: !isNew || !markShown,
        onChange: inView => {
            if (inView) markShown?.(notificationId)
        },
    })

    return (
        <li ref={ref} className="py-4 flex flex-col gap-1">
            <h3 className="m-0 text-m wrap-anywhere">
                {isNew && <span className="mr-2 text-s text-success">Ny</span>}
                {notification.url
                    ? <SiteLink href={hrefOf(notification.url)}>{notification.title}</SiteLink>
                    : notification.title}
            </h3>
            <span className="text-s text-base-content/80">
                {notification.channel.name} · <Date date={notification.createdAt} includeSeconds={false} />
            </span>
            <p className="m-0 whitespace-pre-line wrap-anywhere">{notification.message}</p>
        </li>
    )
}
