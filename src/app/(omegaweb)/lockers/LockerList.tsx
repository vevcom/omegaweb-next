'use client'
import LockerRow, { lockerColumnClassName, lockerRowClassName } from './LockerRow'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Paging } from '@/components/Paging/Paging'
import { LockerPaging } from '@/contexts/paging/LockerPaging'

export default function LockerList() {
    const pickText = usePickText()
    return (
        <div className="w-full my-4 rounded-round overflow-hidden shadow-soft text-m" role="table">
            <div className={`
                ${lockerRowClassName}
                text-base-content font-medium
            `} role="row">
                <span className={lockerColumnClassName.id} role="columnheader">{pickText(texts.locker)}</span>
                <span className={lockerColumnClassName.location} role="columnheader">{pickText(texts.location)}</span>
                <span className={lockerColumnClassName.user} role="columnheader">{pickText(texts.reservedBy)}</span>
                <span className={lockerColumnClassName.group} role="columnheader">{pickText(texts.reservedFor)}</span>
                <span className={lockerColumnClassName.end} role="columnheader">{pickText(texts.until)}</span>
            </div>
            <div className="flex flex-col" role="rowgroup">
                <Paging.EndlessScroll
                    paging={LockerPaging}
                    renderer={locker => <LockerRow locker={locker} key={locker.id} />}
                />
            </div>
        </div>
    )
}
