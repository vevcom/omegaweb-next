'use client'
import SiteLink from '@/components/SiteLink/SiteLink'
import { docsRoutes } from '@/app/(omegaweb)/docs/routes'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight } from '@fortawesome/free-solid-svg-icons'
import type { DocsNode } from '@/services/docs/types'

/**
 * The tree of a tab, with the page being shown marked and in view and the folders on the way to it open. On the tab's
 * own page its only source is open, so that the reader does not meet a single closed folder.
 */
export default function DocsTree({ nodes }: { nodes: DocsNode[] }) {
    const { tab, path = [] } = useParams<{ tab: string, path?: string[] }>()
    const current = [tab, ...path].join('/')
    // The `open` of a folder follows the first page alone. If it changed, React would undo what the reader opened.
    const [first] = useState(!path.length && nodes.length === 1 ? nodes[0].path.join('/') : current)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const link = ref.current?.querySelector('[aria-current=page]')
        for (let folder = link?.closest('details'); folder; folder = folder.parentElement?.closest('details')) {
            folder.open = true
        }
        link?.scrollIntoView({ block: 'nearest' })
    }, [current])

    return (
        <div ref={ref}>
            <NodeList nodes={nodes} current={current} first={first} />
        </div>
    )
}

type PropTypes = {
    nodes: DocsNode[],
    current: string,
    first: string,
}

function NodeList({ nodes, current, first }: PropTypes) {
    return (
        <ul className="list-none">
            {nodes.map(node => (
                <li key={node.path.join('/')}>
                    {node.children.length ? (
                        <details open={`${first}/`.startsWith(`${node.path.join('/')}/`)} className="
                            [&[open]>summary>svg]:rotate-90
                        ">
                            <summary className="
                                flex items-center gap-2 list-none cursor-pointer
                                [&::-webkit-details-marker]:hidden
                            ">
                                <FontAwesomeIcon icon={faChevronRight} className="
                                    size-3! shrink-0 transition-transform duration-300
                                " />
                                <NodeLink node={node} current={current} />
                            </summary>
                            <div className="ml-5">
                                <NodeList nodes={node.children} current={current} first={first} />
                            </div>
                        </details>
                    ) : (
                        <div className="flex ml-5">
                            <NodeLink node={node} current={current} />
                        </div>
                    )}
                </li>
            ))}
        </ul>
    )
}

function NodeLink({ node, current }: { node: DocsNode, current: string }) {
    const [tab, ...path] = node.path
    const isCurrent = node.path.join('/') === current
    return (
        <SiteLink
            to={docsRoutes.tab({ tab }).node({ path })}
            // The tree holds every page, and Next would fetch each one in view ahead of a click.
            prefetch={false}
            aria-current={isCurrent ? 'page' : undefined}
            className={`
                flex items-center py-1 no-underline transition-colors duration-300 scroll-my-4
                max-mobile:min-h-[36px]
                hover:text-primary
                ${isCurrent ? 'text-primary font-bold' : 'text-base-content'}
            `}
        >
            {node.title}
        </SiteLink>
    )
}
