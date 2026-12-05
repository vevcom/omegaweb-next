import CmsImage from './CmsImage'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import type { SpecialCmsImage as SpecialCmsImageT } from '@/prisma-generated-pn-types'
import type { PropTypes as CmsImageProps } from './CmsImage'
import type { ReadSpecialCmsImage } from '@/cms/images/types'
import type { Rule } from '@/services/serviceContract'

export type PropTypes<EntryRule extends Rule, ImplementationParams> =
    & Omit<CmsImageProps<EntryRule, ImplementationParams>, 'cmsImage'>
    & {
        special: SpecialCmsImageT,
        readSpecialCmsImage: ReadSpecialCmsImage
    }

/**
 * Reads a special cms image and renders it with the standard CmsImage, given the owner's submitter of it.
 * @param special - the special cms image to read
 * @param readSpecialCmsImage - the read operation of the service that owns the cms image
 */
export default async function SpecialCmsImage<EntryRule extends Rule, ImplementationParams>({
    special,
    readSpecialCmsImage,
    ...props
}: PropTypes<EntryRule, ImplementationParams>) {
    const res = await readSpecialCmsPart(() => readSpecialCmsImage({ params: { special } }))
    if (!res.success) throw new Error(`No special cms image found for ${special}`)

    return (
        <CmsImage cmsImage={res.part} {...props} />
    )
}
