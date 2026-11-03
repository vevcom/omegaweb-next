'use client'
import { aliasHref, aliasLocalPart } from './aliasPath'
import TextInput from '@/UI/TextInput'
import Link from 'next/link'
import { useState } from 'react'
import { useSelectedLayoutSegment } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faInbox } from '@fortawesome/free-solid-svg-icons'
import type { InboxAlias } from '@/services/mail/inbox/types'

type PropTypes = {
    aliases: InboxAlias[]
}

export default function MailSidebar({ aliases }: PropTypes) {
    const segment = useSelectedLayoutSegment()
    const currentAddress = segment ? decodeURIComponent(segment) : null
    const [filter, setFilter] = useState('')
    const shownAliases = aliases.filter(alias => alias.address.toLowerCase().includes(filter.trim().toLowerCase()))

    return <aside className="flex flex-col gap-2 p-2 text-text">
        <h3
            className="
                flex items-center gap-2 m-0 p-4 rounded-inner bg-surface-raised text-l font-bold text-ink-strong
                [&_svg]:text-[0.8em]
                max-mobile:hidden
            "
        >
            <FontAwesomeIcon icon={faInbox} />
            Innbokser
        </h3>
        {aliases.length === 0 && <p className="m-0 py-2 px-4 text-text-muted">Du har ikke tilgang til noen aliaser</p>}
        {aliases.length > 0 && (
            <TextInput name="aliasFilter" label="Søk etter alias" onChange={event => setFilter(event.target.value)} />
        )}
        {aliases.length > 0 && shownAliases.length === 0 && <p className="m-0 py-2 px-4 text-text-muted">Ingen treff</p>}
        <nav className="
            flex flex-col gap-2
            max-mobile:flex-row max-mobile:overflow-x-auto
        ">
            {shownAliases.map(alias => (
                <Link
                    key={alias.id}
                    href={aliasHref(alias.address)}
                    className={`
                        flex items-center justify-between gap-2 py-3 px-4 ml-6 rounded-inner text-text no-underline
                        transition-colors duration-300
                        hover:bg-surface-hover
                        max-mobile:shrink-0 max-mobile:ml-0
                        ${alias.address === currentAddress ? 'bg-surface-hover font-medium' : 'bg-surface-raised'}
                    `}
                    title={alias.address}
                >
                    <span className="truncate">{aliasLocalPart(alias.address)}</span>
                    {alias.unreadCount > 0 && (
                        <span
                            className="
                                shrink-0 min-w-[1.6em] px-[0.4em] rounded-full bg-accent-blue text-text-inv text-s
                                text-center
                            "
                        >
                            {alias.unreadCount}
                        </span>
                    )}
                </Link>
            ))}
        </nav>
    </aside>
}
