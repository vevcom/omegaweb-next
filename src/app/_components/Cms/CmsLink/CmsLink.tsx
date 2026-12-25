import CmsLinkEditor from './CmsLinkEditor'
import { buttonClassName } from '@/components/UI/buttonClassName'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import type { cmsLinkContract } from '@/cms/links/contract'
import type { CmsLink as CmsLinkT } from '@/prisma-generated-pn-types'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { ComponentProps } from 'react'

export type PropTypes = {
    cmsLink: CmsLinkT
    /** The owner's capability of the link, which saves it and decides who may. */
    capability: ClientCapabilities.Of<typeof cmsLinkContract.update>
    className?: string
    color?: 'primary' | 'secondary' | 'neutral'
    /** Renders the link as a dead button - for a link whose url nobody has filled in yet. */
    disabled?: boolean
} & Pick<ComponentProps<typeof SiteLink>, 'target' | 'rel'>

const secondaryClassName = buttonClassName({
    color: 'neutral',
    className: 'm-0 hover:bg-neutral/90 hover:text-neutral-content',
})

const colorClassNames = {
    primary: buttonClassName({ className: 'm-0' }),
    secondary: secondaryClassName,
    neutral: secondaryClassName,
} as const

export default function CmsLink({
    cmsLink,
    capability,
    className,
    color = 'secondary',
    disabled = false,
    target,
    rel,
}: PropTypes) {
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
                    : <SiteLink href={hrefOf(cmsLink.url)} target={target} rel={rel} className={buttonClass}>
                        {cmsLink.text}
                    </SiteLink>
            }
            <CmsLinkEditor cmsLink={cmsLink} capability={capability} />
        </div>
    )
}
