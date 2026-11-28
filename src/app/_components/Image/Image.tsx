import { resolutionForWidth } from '@/lib/images/resolutionForWidth'
import { imageSourceForResolution, srcSetForImage } from '@/lib/images/imageSource'
import SiteLink from '@/components/SiteLink/SiteLink'
import { hrefOf } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCopyright } from '@fortawesome/free-solid-svg-icons'
import type { ImageResolution } from '@/lib/images/resolutionForWidth'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { ImageProps } from 'next/image'
import type { CSSProperties } from 'react'

export type PropTypes = Omit<ImageProps, 'src' | 'alt'> & {
    image: ExpandedImage,
    width: number,
    resolution?: ImageResolution,
    alt?: string,
    imageContainerClassName?: string,
    creditPlacement?: 'top' | 'bottom',
    hideCredit?: boolean,
    hideCopyRight?: boolean,
    disableLinkingToLicense?: boolean,
    tint?: string,
    tintAspectRatio?: number,
}

const imageClassName = `
    [:where(&)]:relative [:where(&)]:m-0 [:where(&)]:box-border [:where(&)]:flex [:where(&)]:flex-col
    [:where(&)]:w-(--image-width)
    [&>img]:m-0 [&>img]:w-full [&>img]:h-full
`

const creditPlacementClassName = {
    top: 'top-0 left-0',
    bottom: 'bottom-0 left-0',
}

/**
 * A component to display a Image from the database
 * @param alt - (optional) the alt text of the image (will be set to image.alt if not provided)
 * @param image - the image to display
 * @param width - the width of the image - this also determines the resolution of the image to display
 * @param sizes - (optional) the sizes attribute, which defaults to the width. Pass it when CSS
 * displays the image wider than the width, so the browser loads a sharp enough file.
 * @param resolution - (optional) The resolution inferred from the width may be overrided using
 * this prop, but only do so if strictly necessary. The resolution is used to determine which image
 * file to display. Passing this disables srcset, since overriding resolution is a deliberate
 * single choice.
 * @param imageContainerClassName - (optional) the class name of the
 * @param creditPlacement - (optional) the placement of the credit
 * @param hideCredit - (optional) if true, the credit will be hidden
 * @param hideCopyRight - (optional) if true, the copy right will be hidden
 * @param disableLinkingToLicense - (optional) if true, the license will not be linked rather
 * the name will be disblayed alone
 * @param props - the rest of the props to pass to the img tag
 */
export default function Image({
    alt,
    image,
    width,
    sizes,
    resolution: explicitResolution,
    imageContainerClassName,
    creditPlacement = 'bottom',
    hideCredit = false,
    hideCopyRight = false,
    disableLinkingToLicense = false,
    tint,
    tintAspectRatio = 1,
    ...props
}: PropTypes) {
    const url = imageSourceForResolution(image, explicitResolution ?? resolutionForWidth(width))
    const srcSet = explicitResolution ? undefined : srcSetForImage(image)
    const imageWidthStyle = { '--image-width': `${width}px` } as CSSProperties

    return (
        <div style={imageWidthStyle} className={`
            ${imageClassName}
            ${imageContainerClassName}
        `}>
            {tint && image.type === 'SVG' ? (
                <Tinted url={url} tint={tint} aspectRatio={tintAspectRatio} alt={alt || image.alt} />
            ) : (
                <img {...props}
                    width={width}
                    alt={alt || image.alt}
                    src={url}
                    srcSet={srcSet}
                    sizes={srcSet ? sizes ?? `${width}px` : undefined}
                />
            )}
            {image.credit && !hideCredit && (
                <p className={`
                    absolute bg-base-100 text-base-content opacity-50 p-[.5em]
                    ${creditPlacementClassName[creditPlacement]}
                `}>
                    {image.credit}
                </p>
            )}
            {!hideCopyRight && image.licenseLink && (
                <div className="
                    group absolute right-0 top-0 z-2 flex flex-row items-center justify-around no-underline
                    text-base-content
                    hover:bg-base-100 hover:opacity-50
                ">
                    {disableLinkingToLicense ? (
                        <p className="
                            hidden
                            group-hover:inline
                            text-base-content text-s ml-[.5em]
                        ">{image.licenseName}</p>
                    ) : (
                        <SiteLink
                            href={hrefOf(image.licenseLink)}
                            target="_blank"
                            referrerPolicy="no-referrer"
                            className="
                                text-base-content hidden
                                group-hover:inline
                                text-s ml-[.5em]
                            "
                        >
                            {image.licenseName}
                        </SiteLink>
                    )}
                    <FontAwesomeIcon icon={faCopyright} className="text-base-content w-[20px]! h-[20px]! m-[.6em]"/>
                </div>
            )}
        </div>
    )
}

type SrcImageProps = Omit<PropTypes, 'image' | 'resolution'> & {
    src: string
}

/**
 * A component  meant to look like Image but with a src instead of an image. Only used in
 * worst case scenario, probably to render things in /public
 * @param src - the source of the image
 * @param width - the width of the image
 * @returns
 */
export function SrcImage({ src, width, tint, tintAspectRatio = 1, ...props }: SrcImageProps) {
    const imageWidthStyle = { '--image-width': `${width}px` } as CSSProperties

    return (
        <div style={imageWidthStyle} className={imageClassName}>
            {tint ? (
                <Tinted url={src} tint={tint} aspectRatio={tintAspectRatio} alt={props.alt ?? ''} />
            ) : (
                <img {...props} width={width} src={src} />
            )}
        </div>
    )
}

/**
 * An SVG painted in one colour. A mask has no intrinsic size, so aspect-ratio is set inline;
 * `contain` letterboxes a mismatched ratio rather than stretching.
 */
function Tinted({ url, tint, aspectRatio, alt }: { url: string, tint: string, aspectRatio: number, alt: string }) {
    return (
        <div
            className="
                w-full [mask-image:var(--image-tint-mask)] mask-contain mask-no-repeat mask-center bg-(--image-tint-color)
            "
            style={{
                '--image-tint-mask': `url('${url}')`,
                '--image-tint-color': tint,
                aspectRatio,
            } as CSSProperties}
            role="img"
            aria-label={alt}
        />
    )
}
