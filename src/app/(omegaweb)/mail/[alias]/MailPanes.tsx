'use client'
import { aliasHref, aliasLocalPart } from '@/app/(omegaweb)/mail/aliasPath'
import TextInput from '@/UI/TextInput'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import { useDebounce } from '@/hooks/useDebounce'
import { readInboxMailsAction } from '@/services/mail/inbox/actions'
import SiteLink from '@/components/SiteLink/SiteLink'
import useSiteRouter from '@/hooks/useSiteRouter'
import { appHref } from '@/lib/sites/href'
import { useSelectedLayoutSegment } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faPaperclip, faReply } from '@fortawesome/free-solid-svg-icons'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { InboxAlias, InboxMailSummary } from '@/services/mail/inbox/types'

type PropTypes = {
    alias: InboxAlias
    mails: InboxMailSummary[]
    /** The reading pane: the open mail, or a placeholder when none is. */
    children: ReactNode
}

const timeFormat = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' })
const dateFormat = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'Europe/Oslo' })
const dayFormat = new Intl.DateTimeFormat('nb-NO', { dateStyle: 'short', timeZone: 'Europe/Oslo' })

function displayReceivedAt(date: Date) {
    const isToday = dayFormat.format(date) === dayFormat.format(new Date())
    return isToday ? timeFormat.format(date) : dateFormat.format(date)
}

/**
 * The mail list and the reading pane next to it. On mobile only one of them shows at a time:
 * the list, or the mail once one is open.
 */
export default function MailPanes({ alias, mails, children }: PropTypes) {
    const openMailId = useSelectedLayoutSegment()
    const router = useSiteRouter()
    const [search, setSearch] = useState('')
    const [searchResult, setSearchResult] = useState<{ search: string, mails: InboxMailSummary[] } | null>(null)
    // Only the answer to the latest query is kept, so a slow earlier search can't overwrite it.
    const latestSearch = useRef('')

    // Opening a mail marks it read, but the layouts holding the list and the sidebar keep their data on navigation.
    useEffect(() => {
        if (openMailId) router.refresh()
    }, [openMailId, router])

    const searchMails = useDebounce((query: string) => {
        const trimmed = query.trim()
        latestSearch.current = trimmed
        setSearch(trimmed)
        if (!trimmed) return
        void readInboxMailsAction({ params: { address: alias.address, search: trimmed } }).then(result => {
            if (result.success && latestSearch.current === trimmed) setSearchResult({ search: trimmed, mails: result.data })
        })
    }, 300)

    // null while a search is on its way.
    let shownMails: InboxMailSummary[] | null = mails
    if (search) shownMails = searchResult?.search === search ? searchResult.mails : null

    return <div className="flex gap-2 h-full">
        <ScrollArea
            className={`
                flex-[0_0_360px] min-w-0 bg-base-100 rounded-round
                max-mobile:basis-auto max-mobile:w-full
                ${openMailId ? 'max-mobile:hidden' : ''}
            `}
        >
            <section className="text-base-content">
                <header className="flex flex-col p-4 border-b border-base-300">
                    <SiteLink
                        href={appHref('/mail')}
                        className="
                            hidden self-start gap-2 mb-2 py-2 px-4 rounded-inner bg-base-200 text-base-content
                            no-underline transition-colors duration-300
                            hover:bg-base-300
                            max-mobile:inline-flex max-mobile:items-center
                        "
                    >
                        <FontAwesomeIcon icon={faArrowLeft} /> Tilbake
                    </SiteLink>
                    <h2 className="m-0 text-xl text-base-content">{aliasLocalPart(alias.address)}</h2>
                    <span className="text-s text-base-content/80">{alias.address}</span>
                </header>
                <div className="pt-2 px-4">
                    <TextInput name="search" label="Søk i e-post" onChange={event => searchMails(event.target.value)} />
                </div>
                {shownMails === null && <p className="p-4 text-base-content/80">Søker…</p>}
                {shownMails?.length === 0 && (
                    <p className="p-4 text-base-content/80">{search ? 'Ingen treff' : 'Ingen e-poster'}</p>
                )}
                <ul className="flex flex-col gap-1 m-0 p-2 list-none">
                    {shownMails?.map(mail => {
                        const read = mail.read || String(mail.id) === openMailId
                        return <li key={mail.id}>
                            <SiteLink
                                href={aliasHref(alias.address, mail.id)}
                                className={`
                                    flex flex-col gap-0.5 py-3 px-4 rounded-inner border-l-[3px] text-base-content
                                    no-underline transition-colors duration-300
                                    hover:bg-base-300
                                    ${String(mail.id) === openMailId ? 'bg-base-300' : ''}
                                    ${read ? 'border-transparent' : 'border-primary'}
                                `}
                            >
                                <div className="flex items-baseline justify-between gap-2 min-w-0">
                                    <span className={`
                                        truncate
                                        ${read ? '' : 'font-bold'}
                                    `}>{mail.fromName}</span>
                                    <time
                                        dateTime={mail.receivedAt.toISOString()}
                                        suppressHydrationWarning
                                        className="shrink-0 text-s text-base-content/80"
                                    >
                                        {displayReceivedAt(mail.receivedAt)}
                                    </time>
                                </div>
                                <div
                                    className="
                                        flex items-baseline justify-between gap-2 min-w-0
                                        [&>svg]:shrink-0 [&>svg]:text-s [&>svg]:text-base-content/80
                                    "
                                >
                                    <span className={`
                                        truncate
                                        ${read ? '' : 'font-bold'}
                                    `}>{mail.subject}</span>
                                    {mail.replied && <FontAwesomeIcon icon={faReply} title="Besvart" />}
                                    {mail.hasAttachments && <FontAwesomeIcon icon={faPaperclip} />}
                                </div>
                                <span className="truncate text-s text-base-content/80">{mail.preview}</span>
                            </SiteLink>
                        </li>
                    })}
                </ul>
            </section>
        </ScrollArea>
        <ScrollArea
            className={`
                grow min-w-0 bg-base-100 rounded-round
                ${openMailId ? '' : 'max-mobile:hidden'}
            `}
        >
            {children}
        </ScrollArea>
    </div>
}
