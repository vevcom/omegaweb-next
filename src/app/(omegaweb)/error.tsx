'use client'
import { texts } from '@/app/texts'
import { usePickText } from '#pickText'
import { texts as errorTexts } from '@/components/ServiceErrorView/texts'
import { texts as wordTexts } from '@/components/UI/texts'
import Button from '@/components/UI/Button'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { SrcImage } from '@/components/Image/Image'
import { actionErrorText, createActionError } from '@/services/actionError'
import { Smorekopp } from '@/services/error'
import type { PickText } from '@/lib/languages'

/**
 * The boundary for errors thrown during rendering. Service errors of a page's operation never reach it -
 * serverPage and serverLayout render ServiceErrorView for those - so what lands here are genuine
 * bugs, which only carry a plain Error message, and service errors thrown in the browser. A service
 * error a server component throws outside a page's operation comes here as a plain Error too.
*/
export default function ErrorBoundary({ error, reset }: {error: unknown, reset: () => void}) {
    const pickText = usePickText()
    return (
        <div className="
            bg-base-100 px-4 flex-1 flex flex-col justify-center items-center min-h-[50vh]
            [&>button]:absolute [&>button]:top-[calc(56px+20px+var(--gap))] [&>button]:right-[20px] [&>button]:w-auto
        ">
            <PageTitleSetter title={pickText(errorTexts.error)} />
            <div className="
                flex justify-center items-center
                max-mobile:min-h-[50vh]
                [&_h3]:text-base-content [&_h3]:whitespace-pre-line
            ">
                <div className="border-r-2 border-solid border-base-300 pr-[20px] mr-[20px]">
                    <SrcImage
                        src="/images/logo_simple.svg"
                        alt="Logo"
                        width={70}
                        tint="var(--color-base-content)"
                    />
                </div>
                <h3>{messageOf(error, pickText)}</h3>
            </div>
            <Button onClick={reset}>{wordTexts.tryAgain}</Button>
        </div>
    )
}

function messageOf(error: unknown, pickText: PickText) {
    if (error instanceof Smorekopp) return actionErrorText(createActionError(error.errorCode, error.errors), pickText)
    return error instanceof Error ? error.message : pickText(texts.unknownError)
}
