import { htmlContentClassName } from '@/components/Cms/CmsParagraph/htmlContentClassName'
import { displayDate } from '@/lib/dates/displayDate'
import type { VersionWithNotes } from '@/services/versions/types'

export default function Version({ version }: { version: VersionWithNotes }) {
    return (
        <section id={version.version} className="mb-10">
            <h2 className="text-xl mb-1">
                {version.version}
                {version.name !== version.version && <span className="font-normal"> {version.name}</span>}
                {version.current && <span className="text-primary"> (i bruk nå)</span>}
            </h2>
            <p className="text-s text-base-content/70 mb-3">Utgitt {displayDate(version.releasedAt, false)}</p>
            <div
                // Important, since PageWrapper styles every h1 in the page at the same specificity.
                className={`
                    ${htmlContentClassName}
                    [&_h1]:text-l! [&_h1]:normal-case!
                    [&_h2]:text-l
                `}
                dangerouslySetInnerHTML={{ __html: version.notesHtml }}
            />
        </section>
    )
}
