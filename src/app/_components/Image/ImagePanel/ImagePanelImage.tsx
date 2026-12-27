import { default as ImageComponent } from '@/components/Image/Image'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck } from '@fortawesome/free-solid-svg-icons'
import { useRef } from 'react'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { ReactNode } from 'react'

type PropTypes = {
    image: ExpandedImage,
    selected: boolean,
    onOpenDisplay?: () => void,
    onToggleSelect?: () => void,
    admin?: ReactNode,
}

/**
 * One image tile in an ImagePanel. Clicking the tile opens the large display when the panel has
 * one, otherwise it toggles selection. The checkmark button always toggles selection when
 * selection is active. What administrates the image, when the panel is given it, places itself on the tile.
 */
export default function ImagePanelImage({ image, selected, onOpenDisplay, onToggleSelect, admin }: PropTypes) {
    const tileRef = useRef<HTMLButtonElement>(null)

    const handleTileClick = () => {
        if (!onOpenDisplay) {
            onToggleSelect?.()
            return
        }
        // Safari does not focus a button when it is clicked, and the display gives the focus back to what held it.
        tileRef.current?.focus({ preventScroll: true })
        onOpenDisplay()
    }

    return (
        <div className="
            relative size-[200px] overflow-hidden rounded-round p-0 border-3 border-solid border-base-300
            transition-[border-color] duration-300
            hover:border-primary
            [&>*:first-child]:absolute [&>*:first-child]:top-0 [&>*:first-child]:left-0 [&>*:first-child]:w-full
            [&>*:first-child]:h-full
            [&>*:first-child>img]:absolute [&>*:first-child>img]:top-0 [&>*:first-child>img]:left-0
            [&>*:first-child>img]:w-full [&>*:first-child>img]:h-full [&>*:first-child>img]:object-cover
            [&>*:first-child>img]:transition-[scale] [&>*:first-child>img]:duration-500 [&>*:first-child>img]:ease-in-out
            hover:[&>*:first-child>img]:scale-110
        ">
            <ImageComponent hideCopyRight width={200} image={image} />
            {(onOpenDisplay ?? onToggleSelect) && <button
                ref={tileRef}
                className="
                    z-1 absolute top-0 left-0 w-full h-full border-none bg-transparent
                    hover:cursor-pointer
                    focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2
                "
                onClick={handleTileClick}
                aria-label={onOpenDisplay ? `Åpne ${image.name}` : `Velg ${image.name}`}
                aria-pressed={onOpenDisplay ? undefined : selected}
            />}
            {onToggleSelect && (
                <button
                    onClick={onToggleSelect}
                    aria-label={`Velg ${image.name}`}
                    aria-pressed={selected}
                    className={`
                        z-1 absolute top-0 right-0 size-[2em] m-[0.3em] rounded-full border-none text-base-content
                        transition-[background-color] duration-300
                        hover:cursor-pointer
                        [&>svg]:absolute [&>svg]:top-1/2 [&>svg]:left-1/2 [&>svg]:-translate-1/2 [&>svg]:w-[80%]!
                        [&>svg]:h-[80%]!
                        ${selected ? 'bg-primary' : `
                            bg-base-300
                            hover:bg-base-300
                        `}
                    `}
                >
                    <FontAwesomeIcon icon={faCheck} />
                </button>
            )}
            {admin}
        </div>
    )
}
