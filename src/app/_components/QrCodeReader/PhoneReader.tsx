'use client'
import { buzz, scanWithPhone } from './phone'
import { resultOfScan } from './scan'
import ScanFeedback from './ScanFeedback'
import Button from '@/UI/Button'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { OnScan } from './scan'
import type { PhoneScan } from './phone'
import type { Feedback } from './ScanFeedback'
import type { ReactNode } from 'react'

const nothingRead: Record<Extract<PhoneScan, string>, Feedback> = {
    CANCELLED: { status: 'EMPTY', text: '' },
    NO_SCANNER: { status: 'EMPTY', text: '' },
    NO_CAMERA: { status: 'ERROR', text: 'Appen har ikke tilgang til kameraet' },
    FAILED: { status: 'ERROR', text: 'Skanneren svarte ikke' },
}

type PropTypes = {
    onScan: OnScan,
    /** The reader for an app from before it had a scanner. */
    withoutScanner: ReactNode,
}

/** Reads one QR code with the phone's own scanner, which opens at once and covers the app until it has read one. */
export default function PhoneReader({ onScan, withoutScanner }: PropTypes) {
    const [state, setState] = useState<'SCANNING' | 'DONE' | 'STOPPED' | 'NO_SCANNER'>('SCANNING')
    const [feedback, setFeedback] = useState<Feedback>({ status: 'EMPTY', text: '' })
    const opened = useRef(false)

    const scan = async () => {
        setState('SCANNING')
        const read = await scanWithPhone()
        if (typeof read === 'string') {
            setFeedback(nothingRead[read])
            setState(read === 'NO_SCANNER' ? read : 'STOPPED')
            return
        }
        const result = await resultOfScan(onScan, read.text, () => setFeedback({ status: 'WAITING', text: '...' }))
        if (result) buzz(result.success)
        setFeedback(result
            ? { status: result.success ? 'SUCCESS' : 'ERROR', text: result.text }
            : { status: 'EMPTY', text: '' })
        setState(result?.success ? 'DONE' : 'STOPPED')
    }

    const scanAtOnce = useEffectEvent(scan)
    useEffect(() => {
        if (opened.current) return
        opened.current = true
        void scanAtOnce()
    }, [])

    if (state === 'NO_SCANNER') return withoutScanner
    return <div className="m-auto flex w-full max-w-[300px] flex-col items-center gap-2">
        <ScanFeedback feedback={feedback} singleRead />
        {state === 'STOPPED' && <Button color="primary" onClick={() => void scan()}>Skann på nytt</Button>}
    </div>
}
