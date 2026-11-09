'use client'
import { aliasHref, aliasLocalPart } from './aliasPath'
import TextInput from '@/UI/TextInput'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import SiteLink from '@/components/SiteLink/SiteLink'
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

    return <ScrollArea
        className={`
            shrink-0 w-[250px] bg-base-100 rounded-round
            max-mobile:w-auto max-mobile:grow max-mobile:min-h-0
            ${currentAddress ? 'max-mobile:hidden' : ''}
        `}
    >
        <aside className="flex flex-col gap-1 p-2 text-base-content">
            <h3
                className="
                    flex items-center gap-2 mb-1 mx-0 py-2 px-3 border-b border-base-300 text-l font-bold
                    text-base-content
                    [&_svg]:text-[0.8em] [&_svg]:text-inherit
                    [&_path]:text-inherit
                "
            >
                <FontAwesomeIcon icon={faInbox} />
                Innbokser
            </h3>
            {aliases.length === 0 && (
                <p className="m-0 py-2 px-4 text-base-content/80">Du har ikke tilgang til noen aliaser</p>
            )}
            {aliases.length > 0 && (
                <TextInput name="aliasFilter" label="Søk etter alias" onChange={event => setFilter(event.target.value)} />
            )}
            {aliases.length > 0 && shownAliases.length === 0 && (
                <p className="m-0 py-2 px-4 text-base-content/80">Ingen treff</p>
            )}
            <nav className="flex flex-col">
                {shownAliases.map(alias => (
                    <SiteLink
                        key={alias.id}
                        href={aliasHref(alias.address)}
                        className={`
                            flex items-center justify-between gap-2 py-3 px-4 no-underline transition-colors duration-300
                            rounded-inner
                            hover:bg-base-300 hover:text-primary
                            ${alias.address === currentAddress ? 'text-primary' : 'text-base-content'}
                        `}
                        title={alias.address}
                    >
                        <span className="truncate">{aliasLocalPart(alias.address)}</span>
                        {alias.unreadCount > 0 && (
                            <span
                                className="
                                    shrink-0 min-w-[1.6em] px-[0.4em] rounded-full bg-primary text-primary-content text-s
                                    text-center
                                "
                            >
                                {alias.unreadCount}
                            </span>
                        )}
                    </SiteLink>
                ))}
            </nav>
        </aside>
    </ScrollArea>
}
