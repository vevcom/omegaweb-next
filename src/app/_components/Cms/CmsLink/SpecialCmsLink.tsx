import CmsLink from './CmsLink'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import type { PropTypes as CmsLinkProps } from './CmsLink'
import type { SpecialCmsLink as SpecialCmsLinkT } from '@/prisma-generated-pn-types'
import type { ReadSpecialCmsLink } from '@/cms/links/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> =
    & Pick<CmsLinkProps<EntryRule, ImplementationParams>, 'submitter' | 'className' | 'color' | 'disabled'>
    & {
        special: SpecialCmsLinkT,
        readSpecialCmsLink: ReadSpecialCmsLink,
    }

/**
 * Reads a special link and renders it with the standard CmsLink, given the owner's submitter of it.
 * @param special - the special link to read
 * @param readSpecialCmsLink - the read operation of the service that owns the link
 */
export default async function SpecialCmsLink<EntryRule extends Rule, ImplementationParams>({
    special,
    readSpecialCmsLink,
    ...props
}: PropTypes<EntryRule, ImplementationParams>) {
    const res = await readSpecialCmsPart(() => readSpecialCmsLink({ params: { special } }))
    if (!res.success) return <i>Error: {res.message}</i>

    return (
        <CmsLink cmsLink={res.part} {...props} />
    )
}
