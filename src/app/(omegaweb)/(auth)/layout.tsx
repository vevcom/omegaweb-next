import { texts } from './texts'
import { usePickText } from '#pickText'
import StandardImageServer from '@/components/Image/StandardImageServer'
import frontpageStyles from '@/app/(omegaweb)/(frontpage)/page.module.scss'
import React from 'react'

type PropTypes = {
    children: React.ReactNode
}

const heroImage = frontpageStyles.frontImg

export default function AuthLayout({ children }: PropTypes) {
    const pickText = usePickText()
    return (
        <div className="
            flex items-stretch justify-center min-h-[calc(100dvh-56px-3*var(--gap))]
            max-mobile:min-h-[calc(100dvh-120px-4*var(--gap))]
        ">
            <div className="
                flex items-stretch gap-2 w-full
                max-mobile:flex-col
            ">
                <div className="
                    flex-[0_0_min(460px,100%)] flex flex-col items-center justify-center gap-2 py-8 px-6 rounded-round
                    bg-base-100 overflow-y-auto
                    [&>*]:w-full
                    max-mobile:flex-1
                    [@media(max-height:700px)]:justify-start
                ">
                    <div className="
                        grid place-items-center py-4 invert
                        [@media(max-height:700px)]:hidden
                    ">
                        <StandardImageServer
                            standardImage="MAGISK_HATT"
                            alt={pickText(texts.magicHat)}
                            width={120}
                        />
                    </div>
                    {children}
                </div>
                <div className={`
                    flex-1 min-w-0 rounded-round bg-cover bg-center
                    max-mobile:hidden
                    ${heroImage}
                `} />
            </div>
        </div>
    )
}
