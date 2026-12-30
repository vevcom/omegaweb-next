import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBoxOpen } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'

/** What stands where the rows of a list would, when it has none. It is as high as three rows of a table. */
export default function EmptyText({ children }: { children: ReactNode }) {
    return <div className="
        my-4 grid min-h-36 items-center rounded-(--gap) bg-base-200 p-4 text-base-content/80
        in-[td]:my-0
    ">
        {/* Sticky and no wider than the screen in a table, so it is in view also where that scrolls sideways. */}
        <div className="
            flex flex-col items-center gap-2 text-center
            in-[td]:sticky in-[td]:left-4 in-[td]:w-[min(100%,100vw-6rem)]
        ">
            <FontAwesomeIcon icon={faBoxOpen} className="size-8!" />
            <p className="m-0 italic">{children}</p>
        </div>
    </div>
}
