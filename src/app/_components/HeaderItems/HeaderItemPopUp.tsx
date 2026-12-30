
import PopUp from '@/components/PopUp/PopUp'
import React from 'react'
import { FontAwesomeIcon, type FontAwesomeIconProps } from '@fortawesome/react-fontawesome'
import {
    faArchive,
    faCog,
    faEye,
    faFilter,
    faPlus,
    faQrcode,
    faQuestionCircle,
    faTag,
    faUpload,
    faUsers,
} from '@fortawesome/free-solid-svg-icons'
import type { PropTypes as PopUpProps } from '@/components/PopUp/PopUp'

type PropTypes = Omit<PopUpProps, 'showButtonContent'> & { scale?: number, label?: string }

/** A button that shows only its icon says what it opens in `ariaLabel`, unless it is given words to show. */
type IconPropTypes = PropTypes & ({ ariaLabel: string } | { label: string })

function createIconPopUp(icon: FontAwesomeIconProps['icon'], scale?: number): (props: IconPropTypes) => React.ReactNode {
    return createHeaderItemPopUp(icon, scale)
}

const colorClassNames = {
    neutral: `
        bg-base-200 text-base-content
        hover:bg-base-300
    `,
    primary: `
        bg-primary text-primary-content
        hover:bg-[color-mix(in_oklab,var(--color-primary),#000_7%)]
    `,
}

function createHeaderItemPopUp(
    icon: FontAwesomeIconProps['icon'] | null,
    scale = 40,
    defaultLabel?: string,
    color: keyof typeof colorClassNames = 'neutral',
) {
    return function HeadItemPopUp({ showButtonClass, children, scale: overrideScale, label = defaultLabel, ...props }:
                                  PropTypes) {
        const buttonScale = overrideScale ?? scale
        const iconScale = Math.round(buttonScale * (label ? 0.4 : 0.55))
        const iconStyle = { width: `${iconScale}px`, height: `${iconScale}px` }

        return <PopUp
            {...props}
            showButtonContent = {
                label ? (
                    <>
                        <span className="text-m font-medium whitespace-nowrap">{label}</span>
                        {icon && <FontAwesomeIcon style={iconStyle} icon={icon} />}
                    </>
                ) : icon && (
                    <FontAwesomeIcon style={iconStyle} icon={icon} />
                )
            }
            showButtonStyle={{
                height: `${buttonScale}px`,
                ...(label ? {} : { width: `${buttonScale}px` }),
            }}
            showButtonClass={`
                border-none rounded-inner cursor-pointer transition-[background-color,color,box-shadow] duration-300
                ${colorClassNames[color]}
                ${label
        ? `flex flex-row items-center gap-3 ${icon ? 'pr-3.5 pl-5' : 'px-5'} [&_svg]:transition-colors `
                        + `[&_svg]:duration-300 ${color === 'neutral' ? 'hover:[&_svg]:text-primary' : ''}`
        : 'grid place-items-center shrink-0'}
                ${showButtonClass ?? ''}
            `}
        >
            { children }
        </PopUp>
    }
}

/**
 * Component that is a popup using the + icon mostly used as header items to
 * f.ex add users or create new ombul, image, ...
 * Often a Form will be rendered as children. It is the `createItem` of its page's header.
 */
export const AddHeaderItemPopUp = createHeaderItemPopUp(faPlus, 40, 'Ny', 'primary')

/**
 * Component that can be used to show a help pop up for a page
 */
export const HelpHeaderItemPopUp = createIconPopUp(faQuestionCircle, 18)

/**
 * Component that can be used to show a settings pop up for a page
 */
export const SettingsHeaderItemPopUp = createIconPopUp(faCog, 18)

/**
 * Component that can be used to show a pop up about the users of a page. No page uses it now, but
 * the design system shows it, see .design-sync.
 */
export const UsersHeaderItemPopUp = createIconPopUp(faUsers, 18)

/**
 * Component that can be used to show an upload pop up for a page
 */
export const UploadHeaderItemPopUp = createIconPopUp(faUpload)

/**
 * Component that can be used to show a visibility pop up for a page
 */
export const VisibilityHeaderItemPopUp = createIconPopUp(faEye)

/**
 * Component that can be used to show a tag pop up for a page
 */
export const TagHeaderItemPopUp = createIconPopUp(faTag)

/**
 * Component that can be used to show what a list is filtered by in a pop up
 */
export const FilterHeaderItemPopUp = createIconPopUp(faFilter)

/**
 * Component that can be used to show a archive pop up for a page
 */
export const ArchiveHeaderItemPopUp = createHeaderItemPopUp(faArchive, 40, 'Arkiv')

/**
 * Component that can be used to open a QR code scanner in a pop up
 */
export const ScanHeaderItemPopUp = createHeaderItemPopUp(faQrcode, 40, 'Skann')

/**
 * Component that can be used to open everything there is to administrate on a page, by name
 */
export const AdminHeaderItemPopUp = createHeaderItemPopUp(null, 40, 'Administrer')
