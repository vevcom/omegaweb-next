import CmsLink from './CmsLink'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import PickedText from '@/components/UI/PickedText'
import type { PropTypes as CmsLinkProps } from './CmsLink'
import type { SpecialCmsLink as SpecialCmsLinkT } from '@/prisma-generated-pn-types'
import type { ReadSpecialCmsLink } from '@/cms/links/types'

type PropTypes =
    & Pick<CmsLinkProps, 'capability' | 'className' | 'color' | 'disabled'>
    & {
        special: SpecialCmsLinkT,
        readSpecialCmsLink: (args: { params: { special: SpecialCmsLinkT } }) => ReturnType<ReadSpecialCmsLink>,
    }

/**
 * Reads a special link and renders it with the standard CmsLink, given the owner's capability of it.
 * @param special - the special link to read
 * @param readSpecialCmsLink - the server capability that reads it, of the service that owns the link
 */
export default async function SpecialCmsLink({
    special,
    readSpecialCmsLink,
    ...props
}: PropTypes) {
    const res = await readSpecialCmsPart(() => readSpecialCmsLink({ params: { special } }))
    if (!res.success) return <i>Error: <PickedText>{res.message}</PickedText></i>

    return (
        <CmsLink cmsLink={res.part} {...props} />
    )
}
