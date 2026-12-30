'use client'
import { Form } from '@/components/Form/Form'
import SiteLink from '@/components/SiteLink/SiteLink'
import { Submitter } from '@/components/Submitter/Submitter'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { useSession } from '@/auth/session/useSession'
import { feedCapabilities } from '@/capabilities/notifications/feed/capabilities'
import { feedClientCapabilities } from '@/capabilities/notifications/feed/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import useDomainContext from '@/hooks/useDomainContext'
import useActiveNavHref from '@/hooks/useActiveNavHref'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faX } from '@fortawesome/free-solid-svg-icons'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppHref } from '@/lib/sites/href'
import type { FeedItemFiltered, UnseenInFeed } from '@/services/notifications/feed/types'

const MarkAsSeenSubmitter = Submitter.fromCapability(
    { capability: feedCapabilities.markAsSeen },
    ({ Field, Step }) => ({ title, afterSeen, children }: {
        title: string,
        afterSeen: () => void,
        children: ReactNode,
    }) => <>
        <Step afterSave={afterSeen} />
        <Field kind="hidden" name="notificationIds" label="Varslinger" />
        <div className="flex items-start gap-2">
            {children}
            <Form.SubmitButton.Unstyled
                aria-label={`Marker ${title} som sett`}
                className="
                    flex items-center justify-center shrink-0 size-8 border-none bg-transparent text-base-content
                    cursor-pointer
                "
            >
                <FontAwesomeIcon icon={faX} />
            </Form.SubmitButton.Unstyled>
        </div>
        <Form.SubmitError />
    </>,
)

const belowBar = 'top-[calc(56px+3*var(--gap)+env(safe-area-inset-top))]'
/** The career pages have a banner above their bar, of two lines on a phone. */
const belowCareersBars = 'top-[calc(9rem+env(safe-area-inset-top))] max-mobile:top-[calc(12rem+env(safe-area-inset-top))]'
const nothingUnseen: UnseenInFeed = { newest: [], count: 0 }

/**
 * What the user has not seen in their feed, in the top right corner of every page but the feed itself. A phone has room
 * for the newest alone. A visitor, a company user and one who has not finished registering have no corner, and nothing
 * is read for them.
 */
export default function FeedCorner() {
    const session = useSession()
    const user = session.loading ? null : session.session.user
    if (!user?.acceptedTerms) return null
    return <CornerOf key={user.id} userId={user.id} feedHref={omegaLinks.userPage(user, 'feed')} />
}

type CornerProps = {
    userId: number,
    feedHref: AppHref,
}

function CornerOf({ userId, feedHref }: CornerProps) {
    const isInFeed = useActiveNavHref([feedHref]) !== undefined
    return isInFeed ? null : <Unseen userId={userId} feedHref={feedHref} />
}

function Unseen({ userId, feedHref }: CornerProps) {
    const { unseen, read } = useUnseen(userId)
    const site = useDomainContext().site()
    const more = unseen.count - unseen.newest.length

    return (
        <section aria-label="Nytt i feeden" aria-live="polite" className={`
            fixed z-3 flex flex-col gap-2 w-[320px] right-[calc(2*var(--gap)+env(safe-area-inset-right))]
            max-mobile:w-auto max-mobile:left-[calc(2*var(--gap)+env(safe-area-inset-left))]
            ${site.name === 'CAREERS' ? belowCareersBars : belowBar}
        `}>
            {unseen.newest.map(item => (
                <UnseenItem key={item.notificationId} item={item} userId={userId} feedHref={feedHref} afterSeen={read} />
            ))}
            {unseen.count > 1 && (
                <SiteLink href={feedHref} className={`
                    self-end px-3 py-1 rounded-inner border border-base-content/30 bg-base-100 text-base-content shadow-md
                    ${more > 0 ? '' : 'mobile:hidden'}
                `}>
                    <span className="max-mobile:hidden">og {more} til</span>
                    <span className="mobile:hidden">og {unseen.count - 1} til</span>
                </SiteLink>
            )}
        </section>
    )
}

function UnseenItem({ item: { notificationId, notification }, userId, feedHref, afterSeen }: CornerProps & {
    item: FeedItemFiltered,
    afterSeen: () => void,
}) {
    return (
        <div className="
            p-3 rounded-inner border border-base-content/30 bg-base-100 text-base-content shadow-md
            max-mobile:not-first:hidden
        ">
            <Form.Form
                submitter={Submitter.bind(MarkAsSeenSubmitter, { params: { userId }, authorizerData: { userId } })}
                props={{
                    title: notification.title,
                    afterSeen,
                    children: (
                        <SiteLink href={feedHref} className="flex-1 min-w-0 text-base-content no-underline">
                            <b className="block truncate">{notification.title}</b>
                            <span className="line-clamp-2 text-s text-base-content/80 wrap-anywhere">
                                {notification.message}
                            </span>
                        </SiteLink>
                    ),
                }}
                defaultValues={{ notificationIds: [notificationId] }}
                submitButton={false}
            />
        </div>
    )
}

/** The unseen, read as a page is come to and as the tab is returned to. A read that fails leaves what is shown. */
function useUnseen(userId: number) {
    const pathname = usePathname()
    const [unseen, setUnseen] = useState(nothingUnseen)
    const { authorized, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(feedClientCapabilities, 'readUnseen'),
        { authorizerData: { userId } },
    ))
    const lastRead = useRef(0)

    const read = useCallback(async () => {
        const thisRead = ++lastRead.current
        const result = await run({ params: { userId } })
        if (result.success && thisRead === lastRead.current) setUnseen(result.data)
    }, [run, userId])

    useEffect(() => {
        if (authorized) void read()
    }, [authorized, read, pathname])

    useEffect(() => {
        const readWhenShown = () => {
            if (document.visibilityState === 'visible') void read()
        }
        document.addEventListener('visibilitychange', readWhenShown)
        return () => document.removeEventListener('visibilitychange', readWhenShown)
    }, [read])

    return { unseen, read }
}
