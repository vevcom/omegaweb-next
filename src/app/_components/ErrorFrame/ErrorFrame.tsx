import { SrcImage } from '@/components/Image/Image'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import type { ReactNode } from 'react'

type PropTypes = {
    title: string,
    logoWidth?: number,
    /** Lays the logo over the text on a phone, without the line between them, for a text that may be long. */
    stacksOnPhone?: boolean,
    children: ReactNode,
}

/**
 * What stands in place of a page that cannot be shown: the logo, a line and what went wrong. The logo is
 * the file in public, since an error may be shown in the browser alone, where no standard image is read.
 */
export default function ErrorFrame({ title, logoWidth = 70, stacksOnPhone = false, children }: PropTypes) {
    return (
        <div className="bg-base-100 px-4 flex-1 flex flex-col justify-center items-center min-h-[50vh]">
            <PageTitleSetter title={title} />
            <div className={`
                flex justify-center items-center
                max-mobile:min-h-[50vh]
                [&_h3]:text-base-content
                ${stacksOnPhone ? 'max-mobile:flex-col max-mobile:text-center' : ''}
            `}>
                <div className={`
                    border-r-2 border-solid border-base-300 pr-[20px] mr-[20px]
                    ${stacksOnPhone ? 'max-mobile:border-r-0 max-mobile:pr-0 max-mobile:mr-0 max-mobile:mb-[20px]' : ''}
                `}>
                    <SrcImage
                        src="/images/logo_simple.svg"
                        alt="Logo"
                        width={logoWidth}
                        tint="var(--color-base-content)"
                    />
                </div>
                {children}
            </div>
        </div>
    )
}
