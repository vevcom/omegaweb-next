'use client'
import { texts } from './texts'
import { SubmitterContext } from './submitterContext'
import { TabContext } from './tabContext'
import { usePickText } from '#pickText'
import { TabPanel, useTabs } from '@/components/UI/Tabs'
import { useCallback, useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import type { PlacedSoftIssue } from './formStore'
import type { PickText } from '@/lib/languages'
import type { FieldState } from './tabContext'
import type { TabDot } from '@/components/UI/Tabs'
import type { ReactNode } from 'react'

/**
 * A part of a form on a tab of its own, inside `Tabs`. The fields stay in the one submitter, which
 * holds their values and submits them together. A tab with a field that holds an error is marked,
 * and brought forward, and so is one with an input the browser will not submit. A tab with a field
 * that the form's soft check reads has a dot of how it stands: clear, or the worst of what the
 * check found at its fields, with what it found in the check's order.
 */
export default function Tab({ tab, children }: { tab: string, children: ReactNode }) {
    const pickText = usePickText()
    const { reportErrors, reportDot, show } = useTabs()
    const contentRef = useRef<HTMLDivElement>(null)
    const refused = useRef(new Set<string>())
    const checked = useRef(new Map<string, PlacedSoftIssue[]>())
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error('Form.Tab is not inside a submitter.')
    const refusals = useSyncExternalStore(submitter.subscribe, submitter.refusals, submitter.refusals)

    const report = useCallback((path: string, { refused: pathRefused, soft }: FieldState) => {
        if (pathRefused) refused.current.add(path)
        else refused.current.delete(path)
        if (soft) checked.current.set(path, soft)
        else checked.current.delete(path)
        reportErrors(tab, refused.current.size > 0)
        reportDot(tab, dotOf(checked.current, pickText))
    }, [reportErrors, reportDot, tab, pickText])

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

function dotOf(checked: Map<string, PlacedSoftIssue[]>, pickText: PickText): TabDot | undefined {
    if (checked.size === 0) return undefined
    const found = Array.from(checked.values()).flat().sort((one, other) => one.order - other.order)
    if (found.length === 0) return { level: 'ok', label: texts.inOrder }
    return {
        level: found.some(issue => issue.level === 'missing') ? 'missing' : 'warning',
        label: found.map(issue => pickText(issue.message)).join(' '),
    }
}
