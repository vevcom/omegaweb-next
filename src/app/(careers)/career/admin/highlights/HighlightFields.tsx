'use client'
import { texts } from './texts'
import { changedInEachLanguage } from '@/lib/languages'
import { displayDate } from '@/lib/dates/displayDate'
import { eventKinds } from '@/services/events/kinds'
import type { HighlightBody } from './HighlightSubmitters'

/**
 * The targets offered, with the current one kept: an event that has ended or a job ad gone inactive is no
 * longer offered anew, but must stay selectable so the dates can be edited without losing it.
 */
function withCurrent<T extends { id: number }>(offered: T[], current: T | null | undefined): T[] {
    if (!current || offered.some(target => target.id === current.id)) return offered
    return [...offered, current]
}

/** A highlight of either an event or a job ad, the other left as none. */
export default function HighlightFields({ members: { Field }, props: { targets, highlight } }: HighlightBody) {
    const events = withCurrent(targets.events, highlight?.event)
    const jobAds = withCurrent(targets.jobAds, highlight?.jobAd)
    return (
        <>
            <Field
                kind="select"
                name="eventId"
                label={texts.event}
                options={[
                    { value: null, label: texts.none },
                    ...events.map(event => ({
                        value: event.id,
                        label: changedInEachLanguage(eventKinds[event.kind].nameText, kind => (
                            `${kind}: ${event.name} (${displayDate(event.eventStart, false)})`
                        )),
                    })),
                ]}
            />
            <Field
                kind="select"
                name="jobAdId"
                label={texts.jobAd}
                options={[
                    { value: null, label: texts.none },
                    ...jobAds.map(jobAd => ({
                        value: jobAd.id,
                        label: `${jobAd.articleName} (${jobAd.company.name})`,
                    })),
                ]}
            />
            <Field kind="date" name="start" label={texts.start} includeTime />
            <Field kind="date" name="end" label={texts.end} includeTime />
        </>
    )
}
