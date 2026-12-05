'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SectionHandleContext } from '@/cms/ArticleSection/sectionHandleContext'
import { maxSections } from '@/cms/articles/constants'
import type { ArticleSubmitters } from './ArticleSubmitters'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

type PropTypes<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> = {
    submitters: Form.BoundSubmitters<ArticleSubmitters<EntryRule, ImageRule, ImplementationParams>>
    articleId: number
    /** The sections in the order they are shown, each already rendered. */
    sections: { id: number, node: ReactNode }[]
}

const inserterLineClassName = `
    absolute inset-x-0 h-px bg-primary opacity-0 transition-opacity
    group-hover/inserter:opacity-100
    group-focus-within/inserter:opacity-100
`

/**
 * The sections of an article. In edit mode they are dragged into a new order by their handles, and
 * between them, before the first and after the last is a place to put a new one in.
 */
export default function ReorderableSections<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams>({
    submitters,
    articleId,
    sections,
}: PropTypes<EntryRule, ImageRule, ImplementationParams>) {
    const read = sections.map(section => (
        <span key={section.id} className="relative block">{section.node}</span>
    ))
    const full = sections.length >= maxSections
    /** A new section starts as a paragraph. Its toolbar gives it an image or a link. */
    const inserter = (afterSectionId: number | null) => !full && (
        <div className="group/inserter relative h-6 flex items-center justify-center">
            <span className={inserterLineClassName} />
            <Form.Form
                submitter={Form.under(submitters, 'addSection')}
                params={{ articleId }}
                defaultValues={{ includeParts: { cmsParagraph: true }, afterSectionId }}
                submitButton={false}
                refreshOnSuccess
                className="w-auto!"
            />
        </div>
    )

    const sectionWithInserter = (section: { id: number, node: ReactNode } | undefined, handle: ReactNode) => (
        section && <>
            <SectionHandleContext.Provider value={handle}>{section.node}</SectionHandleContext.Provider>
            {inserter(section.id)}
        </>
    )
    const fullText = full && <p className="text-center text-s text-base-content/80">Maks {maxSections} seksjoner er nådd.</p>

    const byId = new Map(sections.map(section => [section.id, section]))
    return <Form.Editable submitter={Form.under(submitters, 'reorderSections')} fallback={read}>
        {inserter(null)}
        <Form.Form
            submitter={Form.under(submitters, 'reorderSections')}
            params={{ articleId }}
            props={{ renderItem: (id, { handle }) => sectionWithInserter(byId.get(id), handle) }}
            autosave
            errorRoom={false}
            refreshOnSuccess
            defaultValues={{ sectionIds: sections.map(section => section.id) }}
        />
        {fullText}
    </Form.Editable>
}
