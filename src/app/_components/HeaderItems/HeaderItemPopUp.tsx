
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

type AccessibleName = { ariaLabel: string } | { label: string }

type ButtonLooks = { icon: FontAwesomeIconProps['icon'] | null, scale?: number, label?: string }

function createIconPopUp(looks: Omit<ButtonLooks, 'label'>): (props: PropTypes & AccessibleName) => React.ReactNode {
    return createHeaderItemPopUp(looks)
}

function createHeaderItemPopUp({ icon, scale = 40, label: defaultLabel }: ButtonLooks) {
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
                border-none rounded-inner bg-base-200 cursor-pointer transition-[background-color,color,box-shadow]
                duration-300 text-base-content
                hover:bg-base-300
                ${label
        ? `flex flex-row items-center gap-3 ${icon ? 'pr-3.5 pl-5' : 'px-5'} text-base-content [&_svg]:text-base-content `
                        + '[&_svg]:transition-colors [&_svg]:duration-300 hover:[&_svg]:text-primary'
        : 'grid place-items-center text-base-content'}
                ${showButtonClass ?? ''}
            `}
        >
            { children }
        </PopUp>
    }
}

export const AddHeaderItemPopUp = createHeaderItemPopUp({ icon: faPlus, label: 'Ny' })
export const ArchiveHeaderItemPopUp = createHeaderItemPopUp({ icon: faArchive, label: 'Arkiv' })
export const ScanHeaderItemPopUp = createHeaderItemPopUp({ icon: faQrcode, label: 'Skann' })
export const AdminHeaderItemPopUp = createHeaderItemPopUp({ icon: null, label: 'Administrer' })

export const HelpHeaderItemPopUp = createIconPopUp({ icon: faQuestionCircle, scale: 18 })
export const SettingsHeaderItemPopUp = createIconPopUp({ icon: faCog, scale: 18 })
/** No page uses it now, but the design system shows it, see .design-sync. */
export const UsersHeaderItemPopUp = createIconPopUp({ icon: faUsers, scale: 18 })
export const UploadHeaderItemPopUp = createIconPopUp({ icon: faUpload })
export const VisibilityHeaderItemPopUp = createIconPopUp({ icon: faEye })
export const TagHeaderItemPopUp = createIconPopUp({ icon: faTag })
export const FilterHeaderItemPopUp = createIconPopUp({ icon: faFilter })
