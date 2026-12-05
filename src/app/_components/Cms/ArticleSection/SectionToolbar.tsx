'use client'
import { sectionBackgrounds } from './sectionBackgrounds'
import { SectionHandleContext } from './sectionHandleContext'
import { Form } from '@/components/Form/Declared/Form'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { imageSizeIncrement, maxImageSize, minImageSize } from '@/cms/articleSections/constants'
import { SectionBackground } from '@/prisma-generated-pn-types'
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
import type { ArticleSectionSubmitters } from './ArticleSectionSubmitters'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { ArticleSection } from '@/prisma-generated-pn-types'
import type { ArticleSectionPart } from '@/cms/articleSections/types'
import type { Rule } from '@/services/serviceContract'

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

type PropTypes<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> = {
    submitters: Form.BoundSubmitters<ArticleSectionSubmitters<EntryRule, ImageRule, ImplementationParams>>
    articleSection: ArticleSection
    /** The parts the section holds, since one it has cannot be added again. */
    has: Record<ArticleSectionPart, boolean>
}

export type SectionLook = { background?: SectionBackground, imageSize?: number, position?: ArticleSection['imagePosition'] }

export type ToolbarButtonLooks = {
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
export default function SectionToolbar<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams>({
    submitters,
    articleSection,
    has,
}: PropTypes<EntryRule, ImageRule, ImplementationParams>) {
    const handle = useContext(SectionHandleContext)

    const params = { articleSectionName: articleSection.name }
    /**
     * A button of the toolbar that sets one thing of how the section is shown. It is a form of its
     * own, keyed by what it sets, so the form after a save is a new one, which takes the next press at once.
     */
    const updateButton = (look: SectionLook, looks: ToolbarButtonLooks) => {
        const { disabled, ...button } = looks
        return <Form.Form
            key={JSON.stringify(look)}
            submitter={Form.under(submitters, 'update')}
            params={params}
            props={{ look, button }}
            defaultValues={look}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        />
    }
    const addPartButton = (part: ArticleSectionPart, button: Omit<ToolbarButtonLooks, 'disabled'>) => (
        <Form.Form
            key={part}
            submitter={Form.under(submitters, 'addPart')}
            params={params}
            props={{ button }}
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        />
    )
    const missingParts = parts.filter(({ part }) => !has[part])

    return (
        <Form.Editable submitter={Form.under(submitters, 'update')}>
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
                {Object.values(SectionBackground).map(background => updateButton({ background }, {
                    title: sectionBackgrounds[background].label,
                    'aria-label': sectionBackgrounds[background].label,
                    'aria-pressed': articleSection.background === background,
                    className: `
                        ${swatchClassName}
                        ${swatchClassNames[background]}
                    `,
                }))}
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
        </Form.Editable>
    )
}
