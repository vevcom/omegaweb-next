'use client'
import { useAttendanceCounts } from './AttendanceCounts'
import { texts } from './texts'
import { usePickText } from '#pickText'

export default function AttendanceCountsPill() {
    const pickText = usePickText()
    const { counts } = useAttendanceCounts()

    return <div className="header-pill items-baseline! px-4 whitespace-nowrap leading-[40px]">
        <span className="
            text-m
            [&>strong]:text-l [&>strong]:text-success
        ">
            <strong>{counts.attended}</strong> / {counts.total}
        </span>
        {counts.attendedFromWaitingList > 0 && <span className="text-s text-base-content/80">
            {pickText(texts.fromWaitingList(counts.attendedFromWaitingList))}
        </span>}
    </div>
}
