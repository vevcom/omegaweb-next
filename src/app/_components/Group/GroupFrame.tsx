import type { ReactNode } from 'react'

/** What a page shows a component of a group in: its heading, and the element around the two. */
export type GroupFrameProps = {
    as: 'section' | 'div',
    className: string,
    heading: ReactNode,
}

export default function GroupFrame({ as: Element, className, heading, children }: GroupFrameProps & {
    children: ReactNode,
}) {
    return <Element className={className}>
        {heading}
        {children}
    </Element>
}
