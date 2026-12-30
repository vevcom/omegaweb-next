import styles from './FinalCountdown.module.scss'
import useInterval from '@/hooks/useInterval'
import { applicationPeriodClientCapabilities } from '@/capabilities/applications/periods/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { useCallback, useRef, useState } from 'react'

type PropTypes = {
    periodName: string
    end: Date
}

// An application sent in the last second is stored a moment after the deadline, and the clock here may be ahead
// of the server's, so the last count is begun this long after it.
const lastCountDelayMs = 60_000

export default function FinalCountdown({ periodName, end }: PropTypes) {
    const [timeLeft, setTimeLeft] = useState<number | null>(11)
    const ref = useRef<HTMLDivElement>(null)

    const [applicants, setApplicants] = useState(0)
    const { run: readNumberOfApplications } = useAction(
        ClientCapabilities.under(applicationPeriodClientCapabilities, 'readNumberOfApplications')
    )

    const lastCountIsIn = useRef(false)
    // The same function between renders, since the interval starts over for another, and the countdown renders every
    // second.
    const countApplicants = useCallback(async () => {
        if (lastCountIsIn.current) return
        const isLastCount = Date.now() >= end.getTime() + lastCountDelayMs
        const res = await readNumberOfApplications({ params: { name: periodName } })
        if (!res.success) return
        setApplicants(res.data)
        if (isLastCount) lastCountIsIn.current = true
    }, [readNumberOfApplications, periodName, end])
    useInterval(countApplicants, 2000)

    // The same function until the second has passed, so that a count that comes in does not start the second over.
    const countDown = useCallback(() => {
        if (timeLeft === null) return
        ref.current?.classList.remove(styles.animate)
        setTimeout(() => ref.current?.classList.add(styles.animate), 100)
        setTimeout(() => setTimeLeft(timeLeft - 1 >= 0 ? timeLeft - 1 : null), 50)
    }, [timeLeft])
    useInterval(countDown, 1000)

    return (
        <div ref={ref} className="
            fixed top-0 left-0 w-screen h-screen flex justify-center items-center scale-0
            [&_h1]:text-[min(10rem,25vw)] [&_h1]:text-error
        ">
            { timeLeft === null ? <h1 className="text-[min(8rem,7vw,12vh)]! text-base-content! text-center">
                {applicants} <br /> søknader
            </h1> : <h1>{timeLeft}</h1> }

        </div>
    )
}
