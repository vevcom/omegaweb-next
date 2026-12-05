import CmsLinkEditor from './CmsLinkEditor'
import { buttonClassName } from '@/components/UI/buttonClassName'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import type { CmsLinkSubmitter } from './CmsLinkSubmitter'
import type { CmsLink as CmsLinkT } from '@/prisma-generated-pn-types'
import type { Form } from '@/components/Form/Declared/Form'
import type { Rule } from '@/services/serviceContract'

export type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    cmsLink: CmsLinkT
    /** The owner's submitter of the link, which saves it and decides who may. */
    submitter: Form.BoundSubmitters<CmsLinkSubmitter<EntryRule, ImplementationParams>>
    className?: string
    color?: 'primary' | 'secondary' | 'neutral'
    /** Renders the link as a dead button - for a link whose url nobody has filled in yet. */
    disabled?: boolean
}

const secondaryClassName = buttonClassName({
    color: 'neutral',
    className: 'm-0 hover:bg-neutral/90 hover:text-neutral-content',
})

const colorClassNames = {
    primary: buttonClassName({ className: 'm-0' }),
    secondary: secondaryClassName,
    neutral: secondaryClassName,
} as const

export default function CmsLink<EntryRule extends Rule, ImplementationParams>({
    cmsLink,
    submitter,
    className,
    color = 'secondary',
    disabled = false,
}: PropTypes<EntryRule, ImplementationParams>) {
    const buttonClass = `
        flex justify-center items-center
        ${colorClassNames[color]}
    `

    return (
        <div
            className={`
                relative min-w-[70px] h-[30px] rounded-round
                [&>*]:absolute [&>*]:top-0 [&>*]:left-0 [&>*]:w-full [&>*]:h-full
                ${className}
            `}
        >
            {
                disabled
                    ? <span aria-disabled className={`
                        ${buttonClass}
                        opacity-50 cursor-default
                        hover:bg-neutral/90
                    `}>
                        {cmsLink.text}
                    </span>
                    : <SiteLink href={hrefOf(cmsLink.url)} className={buttonClass}>{cmsLink.text}</SiteLink>
            }
            <CmsLinkEditor cmsLink={cmsLink} submitter={submitter} />
        </div>
    )
}
