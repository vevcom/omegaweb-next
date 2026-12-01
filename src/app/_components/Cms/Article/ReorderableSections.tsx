'use client'
import {
    AddSectionField,
    AddSectionSubSubmitter,
    ReorderSectionsField,
    ReorderSectionsSubSubmitter,
} from './articleSubSubmitters'
import useEditMode from '@/hooks/useEditMode'
import useSiteRouter from '@/hooks/useSiteRouter'
import ReorderableList from '@/components/UI/ReorderableList'
import { Form } from '@/components/Form/Declared/Form'
import { SectionHandleContext } from '@/cms/ArticleSection/sectionHandleContext'
import { maxSections } from '@/cms/articles/constants'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { ConfiguredAction } from '@/services/actionTypes'
import type { AddSectionToArticleAction, ReorderArticleSectionsAction } from '@/cms/articles/types'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'

type PropTypes = {
    articleId: number
    /** The sections in the order they are shown, each already rendered. */
    sections: { id: number, node: ReactNode }[]
    /** The owner's actions, for an owner not in the contract form. Left out, the owner's article editor saves. */
    actions?: {
        reorderArticleSections: ConfiguredAction<ReorderArticleSectionsAction>
        addSectionToArticle: ConfiguredAction<AddSectionToArticleAction>
    }
    capabilities: CapabilitiesJsObject<'canEdit'>
}

const inserterLineClassName = `
    absolute inset-x-0 h-px bg-primary opacity-0 transition-opacity
    group-hover/inserter:opacity-100
    group-focus-within/inserter:opacity-100
`

const inserterButtonClassName = `
    relative size-6 rounded-full border-none bg-primary text-primary-content grid place-items-center cursor-pointer
    opacity-40 transition-opacity
    hover:opacity-100
    focus-visible:opacity-100
    group-hover/inserter:opacity-100
`

/**
 * The sections of an article. In edit mode they are dragged into a new order by their handles, and
 * between them, before the first and after the last is a place to put a new one in.
 */
export default function ReorderableSections({
    articleId,
    sections,
    actions,
    capabilities,
}: PropTypes) {
    const editable = useEditMode({ authResult: capabilities.canEdit })
    const { refresh } = useSiteRouter()

    if (!editable) {
        return sections.map(section => (
            <span key={section.id} className="relative block">{section.node}</span>
        ))
    }

    const full = sections.length >= maxSections
    /** A new section starts as a paragraph. Its toolbar gives it an image or a link. */
    const inserter = (afterSectionId: number | null) => !full && (
        <div className="group/inserter relative h-6 flex items-center justify-center">
            <span className={inserterLineClassName} />
            {actions ? (
                <button
                    type="button"
                    title="Ny seksjon her"
                    aria-label="Ny seksjon her"
                    onClick={async () => {
                        await actions.addSectionToArticle({
                            data: { includeParts: { cmsParagraph: true }, afterSectionId },
                        })
                        refresh()
                    }}
                    className={inserterButtonClassName}
                >
                    <FontAwesomeIcon icon={faPlus} className="text-xs" />
                </button>
            ) : (
                <AddSectionSubSubmitter
                    params={{ articleId }}
                    defaultValues={{ includeParts: { cmsParagraph: true }, afterSectionId }}
                    submitButton={false}
                    refreshOnSuccess
                    className="w-auto!"
                >
                    <AddSectionField kind="hidden" name="includeParts" label="Deler" />
                    <AddSectionField kind="hidden" name="afterSectionId" label="Etter seksjon" />
                    <Form.UnstyledSubmitButton
                        title="Ny seksjon her"
                        aria-label="Ny seksjon her"
                        className={inserterButtonClassName}
                    >
                        <FontAwesomeIcon icon={faPlus} className="text-xs" />
                    </Form.UnstyledSubmitButton>
                    <Form.SubmitError errorRoom={false} />
                </AddSectionSubSubmitter>
            )}
        </div>
    )

    const sectionWithInserter = (section: { id: number, node: ReactNode } | undefined, handle: ReactNode) => (
        section && <>
            <SectionHandleContext.Provider value={handle}>{section.node}</SectionHandleContext.Provider>
            {inserter(section.id)}
        </>
    )
    const fullText = full && <p className="text-center text-s text-base-content/80">Maks {maxSections} seksjoner er nådd.</p>

    if (actions) {
        return <>
            {inserter(null)}
            <ReorderableList
                items={sections}
                getId={section => section.id}
                saveOrder={sectionIds => actions.reorderArticleSections({ data: { sectionIds } })}
                renderItem={(section, { handle }) => sectionWithInserter(section, handle)}
            />
            {fullText}
        </>
    }

    const byId = new Map(sections.map(section => [section.id, section]))
    return <>
        {inserter(null)}
        <ReorderSectionsSubSubmitter
            params={{ articleId }}
            autosave
            errorRoom={false}
            refreshOnSuccess
            defaultValues={{ sectionIds: sections.map(section => section.id) }}
        >
            <ReorderSectionsField
                kind="order"
                name="sectionIds"
                label="Rekkefølge"
                errorRoom={false}
                renderItem={(id, { handle }) => sectionWithInserter(byId.get(id), handle)}
            />
        </ReorderSectionsSubSubmitter>
        {fullText}
    </>
}
