'use client'
import { docsContentClassName } from './docsContentClassName'
import useSiteRouter from '@/hooks/useSiteRouter'
import { isAppPath } from '@/lib/sites/href'
import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'

export default function DocsArticle({ html }: { html: string }) {
    const ref = useRef<HTMLElement>(null)
    const router = useSiteRouter()

    const scrollToAnchor = () => {
        const headings = ref.current?.querySelectorAll('[id]') ?? []
        Array.from(headings).find(({ id }) => `#${encodeURIComponent(id)}` === location.hash)?.scrollIntoView()
    }
    // The page is streamed, so the browser may look for the anchor while the article is still hidden.
    useEffect(scrollToAnchor, [html])

    // The browser restores the scroll of the window alone, and the article scrolls in a container of its own.
    useEffect(() => {
        const { pathname } = location
        const followAddress = () => {
            if (location.pathname !== pathname) return
            if (location.hash) scrollToAnchor()
            else ref.current?.parentElement?.scrollTo({ top: 0 })
        }
        window.addEventListener('popstate', followAddress)
        return () => window.removeEventListener('popstate', followAddress)
    }, [html])

    // The links are plain anchors, so the browser would load the site anew and the tree would lose its state.
    const followLink = (event: MouseEvent) => {
        const href = event.target instanceof Element ? event.target.closest('a')?.getAttribute('href') : null
        const opensElsewhere = event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
        if (!href || !isAppPath(href) || opensElsewhere) return
        event.preventDefault()
        // Next does not scroll again to the anchor already in the address.
        if (new URL(href, location.href).href === location.href) scrollToAnchor()
        else router.push(href)
    }

    return (
        <article
            ref={ref}
            onClick={followLink}
            className={docsContentClassName}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    )
}
