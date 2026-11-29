'use client'
import { SubmitterContext } from './submitterContext'
import { TabContext } from './tabContext'
import { TabPanel, useTabs } from '@/components/UI/Tabs'
import { useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

/**
 * A part of a form on a tab of its own, inside `Tabs`. The fields stay in the one submitter, which
 * holds their values and submits them together. A tab with a field that holds an error is marked,
 * and brought forward, and so is one with an input the browser will not submit.
 */
export default function Tab({ tab, children }: { tab: string, children: ReactNode }) {
    const { reportErrors, show } = useTabs()
    const contentRef = useRef<HTMLDivElement>(null)
    const refused = useRef(new Set<string>())
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error('Form.Tab is not inside a submitter.')
    const refusals = useSyncExternalStore(submitter.subscribe, submitter.refusals, submitter.refusals)

    const report = useCallback((path: string, pathRefused: boolean) => {
        if (pathRefused) refused.current.add(path)
        else refused.current.delete(path)
        reportErrors(tab, refused.current.size > 0)
    }, [reportErrors, tab])

    // A submit refused for a field on this tab brings it forward, also when the field showed its error before.
    // `show` renders at once, which React does not allow while it commits.
    useEffect(() => {
        if (refusals === 0 || refused.current.size === 0) return undefined
        const timer = setTimeout(() => show(tab))
        return () => clearTimeout(timer)
    }, [refusals, show, tab])

    // The browser stops a save on an input it finds invalid, and can only say why on one that is
    // showing. `invalid` does not bubble, so it is caught on its way down, and the tab is showing
    // by the time the browser points at the input.
    useEffect(() => {
        const content = contentRef.current
        if (!content) return undefined
        const showTab = () => show(tab)
        content.addEventListener('invalid', showTab, true)
        return () => content.removeEventListener('invalid', showTab, true)
    }, [show, tab])

    return <TabPanel tab={tab}>
        <TabContext.Provider value={report}>
            <div ref={contentRef}>{children}</div>
        </TabContext.Provider>
    </TabPanel>
}
