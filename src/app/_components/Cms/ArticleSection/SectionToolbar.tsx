'use client'
import { sectionBackgrounds } from './sectionBackgrounds'
import { SectionHandleContext } from './sectionHandleContext'
import {
    AddPartField,
    AddPartSubSubmitter,
    SectionUpdateField,
    SectionUpdateSubSubmitter,
} from './articleSectionSubSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import useEditMode from '@/hooks/useEditMode'
import useSiteRouter from '@/hooks/useSiteRouter'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { imageSizeIncrement, maxImageSize, minImageSize } from '@/cms/articleSections/constants'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faArrowRightArrowLeft,
    faImage,
    faLink,
    faMaximize,
    faMinimize,
    faParagraph,
    faPlus,
} from '@fortawesome/free-solid-svg-icons'
import { useContext } from 'react'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { ArticleSection, SectionBackground } from '@/prisma-generated-pn-types'
import type {
    AddPartToArticleSectionAction,
    ArticleSectionPart,
    UpdateArticleSectionAction,
} from '@/cms/articleSections/types'
import type { ConfiguredAction } from '@/services/actionTypes'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'

const swatchClassNames: Record<SectionBackground, string> = {
    NONE: 'bg-transparent border-dashed',
    BASE_100: 'bg-base-100',
    BASE_200: 'bg-base-200',
    BASE_300: 'bg-base-300',
}

const parts: { part: ArticleSectionPart, label: string, icon: IconDefinition }[] = [
    { part: 'cmsParagraph', label: 'Legg til avsnitt', icon: faParagraph },
    { part: 'cmsImage', label: 'Legg til bilde', icon: faImage },
    { part: 'cmsLink', label: 'Legg til lenke', icon: faLink },
]

const dividerClassName = 'w-px self-stretch bg-base-content/20'

type PropTypes = {
    articleSection: ArticleSection
    /** The parts the section holds, since one it has cannot be added again. */
    has: Record<ArticleSectionPart, boolean>
    /** The owner's actions, for an owner not in the contract form. Left out, the owner's article editor saves. */
    actions?: {
        updateArticleSection: UpdateArticleSectionAction
        addPartToArticleSection: ConfiguredAction<AddPartToArticleSectionAction>
    }
    capabilities: CapabilitiesJsObject<'canEdit'>
}

type SectionLook = { background?: SectionBackground, imageSize?: number, position?: ArticleSection['imagePosition'] }

type ToolbarButtonLooks = {
    title: string,
    'aria-label': string,
    'aria-pressed'?: boolean,
    disabled?: boolean,
    className: string,
    children?: ReactNode,
}

const swatchClassName = `
    size-5 shrink-0 mx-0.5 rounded-full border border-base-content/40 cursor-pointer
    aria-pressed:ring-2 aria-pressed:ring-primary
`

const iconClassName = buttonClassName({ variant: 'icon', color: 'neutral' })

/**
 * Everything that is set for a section as a whole, in one bar that shows in edit mode while the
 * section is pointed at or worked in: its place among the sections, its background, its image's
 * side and size, and the parts it can still be given.
 */
export default function SectionToolbar({
    articleSection,
    has,
    actions,
    capabilities,
}: PropTypes) {
    const editable = useEditMode({ authResult: capabilities.canEdit })
    const { refresh } = useSiteRouter()
    const handle = useContext(SectionHandleContext)

    if (!editable) return null

    const params = { articleSectionName: articleSection.name }
    /**
     * A button of the toolbar that sets one thing of how the section is shown. For an owner in the
     * contract form it is a form of its own, keyed by what it sets, so the form after a save is a new
     * one, which takes the next press at once.
     */
    const updateButton = (data: SectionLook, looks: ToolbarButtonLooks) => {
        if (actions) {
            const { children, ...attributes } = looks
            return <button {...attributes} key={looks.title} type="button" onClick={async () => {
                await actions.updateArticleSection({ params }, { data })
                refresh()
            }}>{children}</button>
        }
        const { disabled, ...buttonLooks } = looks
        return <SectionUpdateSubSubmitter
            key={JSON.stringify(data)}
            params={params}
            defaultValues={data}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        >
            {data.background !== undefined && <SectionUpdateField kind="hidden" name="background" label="Bakgrunn" />}
            {data.imageSize !== undefined && <SectionUpdateField kind="hidden" name="imageSize" label="Bildestørrelse" />}
            {data.position !== undefined && <SectionUpdateField kind="hidden" name="position" label="Bildets side" />}
            <ToolbarSubmitButton {...buttonLooks} />
        </SectionUpdateSubSubmitter>
    }
    const addPartButton = (part: ArticleSectionPart, looks: ToolbarButtonLooks) => {
        if (actions) {
            const { children, ...attributes } = looks
            return <button {...attributes} key={part} type="button" onClick={async () => {
                await actions.addPartToArticleSection({ data: { part } })
                refresh()
            }}>{children}</button>
        }
        return <AddPartSubSubmitter
            key={part}
            params={params}
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        >
            <AddPartField kind="hidden" name="part" label="Del" />
            <ToolbarSubmitButton {...looks} />
        </AddPartSubSubmitter>
    }
    const missingParts = parts.filter(({ part }) => !has[part])

    return (
        <div
            role="toolbar"
            aria-label="Seksjon"
            data-section-toolbar
            className="
                absolute -top-5 right-4 z-3 flex items-center gap-1 p-1 rounded-round bg-base-300 border
                border-base-content/20 shadow-md opacity-0 transition-opacity
                group-hover/section:opacity-100
                group-focus-within/section:opacity-100
                pointer-coarse:opacity-100
            "
        >
            {handle}
            {handle && <span className={dividerClassName} />}
            {(Object.keys(sectionBackgrounds) as SectionBackground[]).map(background => (actions ? (
                <button
                    key={background}
                    type="button"
                    title={sectionBackgrounds[background].label}
                    aria-label={sectionBackgrounds[background].label}
                    aria-pressed={articleSection.background === background}
                    onClick={async () => {
                        await actions.updateArticleSection({ params }, { data: { background } })
                        refresh()
                    }}
                    className={`
                        ${swatchClassName}
                        ${swatchClassNames[background]}
                    `}
                />
            ) : updateButton({ background }, {
                title: sectionBackgrounds[background].label,
                'aria-label': sectionBackgrounds[background].label,
                'aria-pressed': articleSection.background === background,
                className: `
                    ${swatchClassName}
                    ${swatchClassNames[background]}
                `,
            })))}
            {has.cmsImage && <>
                <span className={dividerClassName} />
                {updateButton({ position: articleSection.imagePosition === 'LEFT' ? 'RIGHT' : 'LEFT' }, {
                    title: 'Flytt bildet til den andre siden',
                    'aria-label': 'Flytt bildet til den andre siden',
                    className: iconClassName,
                    children: <FontAwesomeIcon icon={faArrowRightArrowLeft} />,
                })}
                {updateButton({ imageSize: articleSection.imageSize - imageSizeIncrement }, {
                    title: 'Mindre bilde',
                    'aria-label': 'Mindre bilde',
                    disabled: articleSection.imageSize - imageSizeIncrement < minImageSize,
                    className: iconClassName,
                    children: <FontAwesomeIcon icon={faMinimize} />,
                })}
                {updateButton({ imageSize: articleSection.imageSize + imageSizeIncrement }, {
                    title: 'Større bilde',
                    'aria-label': 'Større bilde',
                    disabled: articleSection.imageSize + imageSizeIncrement > maxImageSize,
                    className: iconClassName,
                    children: <FontAwesomeIcon icon={faMaximize} />,
                })}
            </>}
            {missingParts.length > 0 && <span className={dividerClassName} />}
            {missingParts.map(({ part, label, icon }) => addPartButton(part, {
                title: label,
                'aria-label': label,
                className: buttonClassName({
                    variant: 'icon',
                    color: 'neutral',
                    className: 'w-auto! px-2 grid-flow-col gap-1',
                }),
                children: <>
                    <FontAwesomeIcon icon={faPlus} className="text-xs" />
                    <FontAwesomeIcon icon={icon} />
                </>,
            }))}
        </div>
    )
}

/** The button of one of the toolbar's forms, with the error that belongs to no field under it, over what is below. */
function ToolbarSubmitButton({ children, ...attributes }: Omit<ToolbarButtonLooks, 'disabled'>) {
    return <>
        <Form.UnstyledSubmitButton {...attributes}>{children}</Form.UnstyledSubmitButton>
        <Form.SubmitError className="
            absolute top-full right-0 z-4 mt-1 px-2 py-1 rounded-inner whitespace-nowrap bg-base-100 text-s
        " />
    </>
}
