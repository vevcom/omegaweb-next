'use client'
import { sectionBackgrounds } from './sectionBackgrounds'
import { SectionHandleContext } from './sectionHandleContext'
import { AddPartSubmitter, UpdateSectionSubmitter } from './ArticleSectionSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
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
import type { SectionLook, ToolbarButtonLooks } from './ArticleSectionSubmitters'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { ArticleSection } from '@/prisma-generated-pn-types'
import type { ArticleSectionPart } from '@/cms/articleSections/types'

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
    capabilities: ClientCapabilities.Of<typeof articleSectionContract, 'update' | 'addPart'>
    articleSection: ArticleSection
    /** The parts the section holds, since one it has cannot be added again. */
    has: Record<ArticleSectionPart, boolean>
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
export default function SectionToolbar({ capabilities, articleSection, has }: PropTypes) {
    const handle = useContext(SectionHandleContext)

    const update = Submitter.setCapability(UpdateSectionSubmitter, ClientCapabilities.under(capabilities, 'update'))
    const addPart = Submitter.setCapability(AddPartSubmitter, ClientCapabilities.under(capabilities, 'addPart'))
    const params = { articleSectionName: articleSection.name }
    /**
     * A button of the toolbar that sets one thing of how the section is shown. It is a form of its
     * own, keyed by what it sets, so the form after a save is a new one, which takes the next press at once.
     */
    const updateButton = (look: SectionLook, looks: ToolbarButtonLooks) => {
        const { disabled, ...button } = looks
        return <Form.Form
            key={JSON.stringify(look)}
            submitter={Submitter.bind(update, { params })}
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
            submitter={Submitter.bind(addPart, { params })}
            props={{ button }}
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
            className="w-auto!"
        />
    )
    const missingParts = parts.filter(({ part }) => !has[part])

    return (
        <Form.Editable submitter={update}>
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
