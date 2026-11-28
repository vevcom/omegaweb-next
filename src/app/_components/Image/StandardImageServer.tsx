import Image, { SrcImage } from './Image'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { withFallback, withPageSession } from '@/app/ServerPage'
import { cache } from 'react'
import type { PropTypes as ImagePropTypes } from './Image'
import type { StandardImage as StandardImageT } from '@/prisma-generated-pn-types'
import type React from 'react'

type PropTypes = Omit<ImagePropTypes, 'image'> & {
    standardImage: StandardImageT,
    children?: React.ReactNode,
}

const fallbackImage = '/images/fallback.jpg'

/** Read once in a render for each standard image, however many places show it. */
const standardImageOfRender = cache((standardImage: StandardImageT) => withPageSession(() => withFallback(
    standardImageCollectionOperations.readStandardImage({ params: { standardImage } }),
    null
)))

/**
 * WARNING: This component is only meant for the server
 * A component that fetches a standard image and displays it. Unlike SpecialCmsImage, standard
 * images are resolved/generated from static config rather than being admin-editable, so this
 * component is read-only. Falls back to a static placeholder if the standard image cannot be
 * resolved at all (should essentially never happen, as it self-heals from static config).
 * @param standardImage - the standard image to display
 * @returns
 */
export default async function StandardImageServer({ standardImage, children, className = '', ...props }: PropTypes) {
    const image = await standardImageOfRender(standardImage)

    return (
        <div className={`
            [:where(&)]:relative [:where(&)]:isolate [:where(&)]:table
            ${className}
        `}>
            {image ? (
                <Image image={image} {...props} />
            ) : (
                <SrcImage src={fallbackImage} {...props} />
            )}
            {children && <div className="absolute top-0 left-0 w-full h-full flex">{children}</div>}
        </div>
    )
}
