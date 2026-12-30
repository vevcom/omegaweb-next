import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import HeaderRow from '@/components/HeaderItems/HeaderRow'
import React from 'react'
import type { HeaderRowProps } from '@/components/HeaderItems/HeaderRow'

export default function PageWrapper({
    children,
    fillHeight = false,
    hideTitle = false,
    transparent = false,
    className,
    ...headerItems
}: HeaderRowProps & {
    children: React.ReactNode,
    fillHeight?: boolean,
    hideTitle?: boolean,
    /** For pages laid out as islands: drops the wrapper's base-100 panel so the page background shows through. */
    transparent?: boolean,
    /** Extra class for page-specific tweaks (e.g. rounding, spacing) without touching the shared default. */
    className?: string,
}) {
    const wrapperClass = `
        min-h-full size-full self-start
        [&_h1]:font-secondary [&_h1]:text-xxl [&_h1]:capitalize
        ${transparent ? 'bg-transparent' : 'bg-base-100'}
        ${className}
    `
    const scrollerClass = `
        ${transparent ? 'p-0' : 'p-4'}
        ${fillHeight ? 'flex flex-col' : ''}
    `
    const headerClass = `
        has-[>div>*]:mb-4
        ${transparent ? 'pt-4 px-4' : ''}
        ${fillHeight ? 'shrink-0' : ''}
    `

    return (
        <ScrollArea className={wrapperClass} scrollerClassName={scrollerClass}>
            {!hideTitle && (
                <div className={headerClass}>
                    <HeaderRow {...headerItems} />
                </div>
            )}

            <div className={`
                min-h-0
                ${fillHeight ? 'flex-1' : ''}
            `}>
                { children }
            </div>
        </ScrollArea>
    )
}
