'use client'
import Version from './Version'
import { VersionPaging } from '@/contexts/paging/VersionPaging'
import { Paging } from '@/components/Paging/Paging'
import { Fragment, useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'

/** The versions, read as far as the one a link names in its hash, and further as the reader scrolls. */
export default function VersionList({ serverRendered }: { serverRendered: ReactNode }) {
    const linkedTag = useSyncExternalStore(onHashChange, () => window.location.hash.slice(1), () => '')
    const readerScrolled = useReaderScrolledSince(linkedTag)

    return <>
        {serverRendered}
        <Paging.EndlessScroll
            paging={VersionPaging}
            readUntil={linkedTag ? ({ version }) => version === linkedTag : undefined}
            renderer={version => <Fragment key={version.version}>
                <Version version={version} />
                {version.version === linkedTag && <ScrollTo id={linkedTag} unless={readerScrolled} />}
            </Fragment>}
        />
    </>
}

function ScrollTo({ id, unless }: { id: string, unless: RefObject<boolean> }) {
    useEffect(() => {
        if (!unless.current) document.getElementById(id)?.scrollIntoView()
    }, [id, unless])
    return null
}

/** Whether the reader has scrolled, with the wheel or a finger, since the tag was linked to. */
function useReaderScrolledSince(linkedTag: string) {
    const scrolled = useRef(false)
    useEffect(() => {
        scrolled.current = false
        const onScroll = () => {
            scrolled.current = true
        }
        window.addEventListener('wheel', onScroll, { passive: true })
        window.addEventListener('touchmove', onScroll, { passive: true })
        return () => {
            window.removeEventListener('wheel', onScroll)
            window.removeEventListener('touchmove', onScroll)
        }
    }, [linkedTag])
    return scrolled
}

function onHashChange(listener: () => void) {
    window.addEventListener('hashchange', listener)
    return () => window.removeEventListener('hashchange', listener)
}
