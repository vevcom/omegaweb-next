import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'

const cardClassName = 'bg-base-100 rounded-round'
const cardRoomClassName = `
    p-6
    max-mobile:p-4
`

/** One block of the event page: a card with a title and rows of information. */
export default function EventSection({ title, children }: { title: string, children: ReactNode }) {
    return <section className={`
        ${cardClassName}
        ${cardRoomClassName}
        flex flex-col gap-3
        [&>h2]:m-0 [&>h2]:pb-2 [&>h2]:border-b [&>h2]:border-base-300 [&>h2]:text-l [&>h2]:font-bold
        [&>p]:m-0
        [&_p:empty]:hidden
    `}>
        <h2>{title}</h2>
        {children}
    </section>
}

/** An EventSection that is one line, its title and what `state` says of what is in it, until it is pressed. */
export function FoldedEventSection({ title, state, children }: { title: string, state: string, children: ReactNode }) {
    return <section className={cardClassName}>
        <details className="group">
            {/* The room of the card is in the line, so that it is pressed anywhere in the closed card. */}
            <summary className={`
                ${cardRoomClassName}
                flex items-center gap-3 rounded-round list-none cursor-pointer
                group-open:pb-2
                [&::-webkit-details-marker]:hidden
            `}>
                <h2 className="m-0 text-l font-bold">{title}</h2>
                <span className="text-base-content/80">{state}</span>
                <FontAwesomeIcon icon={faChevronRight} className="
                    ml-auto transition-transform duration-300
                    group-open:rotate-90
                " />
            </summary>
            <div className={`
                ${cardRoomClassName}
                group-open:pt-0
            `}>
                <div className="border-t border-base-300">{children}</div>
            </div>
        </details>
    </section>
}

/** A part of an EventSection under a heading of its own, with a line between it and what is above. */
export function EventSubSection({ title, children }: { title: string, children: ReactNode }) {
    return <section className="
        flex flex-col gap-3 pt-3 border-t border-base-300
        [&>h3]:m-0 [&>h3]:text-l [&>h3]:font-bold
    ">
        <h3>{title}</h3>
        {children}
    </section>
}
