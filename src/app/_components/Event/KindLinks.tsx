import SiteLink from '@/components/SiteLink/SiteLink'
import type { LinkHref } from '@/lib/routes/link'

export type KindChoice = {
    name: string,
    href: LinkHref,
    picked: boolean,
    /** Whether it leads to the list already shown, as "Alle" does while it is picked. */
    leadsHere?: boolean,
}

/** The links that narrow a list of events to kinds, with those picked marked. */
export default function KindLinks({ choices, onLedNowhere }: {
    choices: KindChoice[],
    /** Called when a link that leads to the list already shown is pressed. */
    onLedNowhere?: () => void,
}) {
    return <nav aria-label="Type arrangement" className="flex flex-wrap items-center gap-1">
        {choices.map(({ name, href, picked, leadsHere }) => (
            <SiteLink
                key={name}
                to={href}
                aria-current={picked ? 'true' : undefined}
                onClick={leadsHere ? onLedNowhere : undefined}
                className={`
                    px-3 py-1 rounded-inner no-underline whitespace-nowrap
                    ${picked ? 'bg-primary text-primary-content font-bold' : `
                        text-base-content
                        hover:bg-base-300
                    `}
                `}
            >
                {name}
            </SiteLink>
        ))}
    </nav>
}
