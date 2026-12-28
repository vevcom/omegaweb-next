'use client'
import { qrCodeReaderConfig } from './constants'
import { buzzOfFeed } from './phone'
import PhoneReader from './PhoneReader'
import { resultOfScan } from './scan'
import ScanFeedback from './ScanFeedback'
import { isInApp } from '@/components/NativeApp/phonePlugins'
import { Html5QrcodeScanner } from 'html5-qrcode'
import { useEffect, useEffectEvent, useId, useState, useSyncExternalStore } from 'react'
import type { Feedback } from './ScanFeedback'
import type { OnScan, ScanResult } from './scan'

export type { ScanResult }

type PropTypes = {
    /**
     * Called with the text of every code read. What it returns is shown under the camera; null leaves
     * what is shown as it is, for a read the caller chose to ignore. A caller doing slow work for a
     * read (a request to the server) calls `showWaiting` before it, so the reader shows it is busy.
     */
    onScan: OnScan,
    /** Stops scanning after the first read that succeeds. */
    singleRead?: boolean,
    /** The size (in pixels) of the square the code is scanned within. */
    qrboxSize?: number,
}

const neverChanges = () => () => undefined

/**
 * Reads QR codes and shows the outcome of each read. What a code means is up to the caller:
 * OmegaIdReader reads OmegaId tokens with it, the locker page reads locker links. A single code is
 * read with the phone's own scanner in an app. That closes with every read, so codes read one after
 * another go by the camera feed there too.
 */
export default function QrCodeReader(props: PropTypes) {
    const inApp = useSyncExternalStore(neverChanges, isInApp, () => false)
    const cameraReader = <CameraReader {...props} />
    if (!inApp || !props.singleRead) return cameraReader
    return <PhoneReader onScan={props.onScan} withoutScanner={cameraReader} />
}

/** A camera feed in the page. */
function CameraReader({ onScan, singleRead = false, qrboxSize }: PropTypes) {
    const [feedback, setFeedback] = useState<Feedback>({
        status: 'EMPTY',
        text: '',
    })

    const qrcodeRegionId = useId()
    // The scanner is set up once; a read always reaches the latest onScan.
    const scan = useEffectEvent((text: string, showWaiting: () => void) => resultOfScan(onScan, text, showWaiting))

    useEffect(() => {
        const html5QrcodeScanner = new Html5QrcodeScanner(qrcodeRegionId, {
            ...qrCodeReaderConfig,
            // html5-qrcode rejects a box wider than the video, which a narrow phone would hit.
            ...(qrboxSize ? {
                qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
                    const size = Math.min(qrboxSize, viewfinderWidth, viewfinderHeight)
                    return { width: size, height: size }
                },
            } : {}),
        }, false)

        const buzzOnce = buzzOfFeed()
        let reading = false
        const handleRead = async (text: string) => {
            // The camera keeps reading while a read is handled; those reads are dropped.
            if (reading) return
            reading = true

            const result = await scan(text, () => setFeedback({ status: 'WAITING', text: '...' }))
            reading = false
            // An ignored read leaves the outcome of the last one showing.
            if (result === null) return
            buzzOnce(text, result)

            if (result.success && singleRead) {
                html5QrcodeScanner.clear().catch(() => {})
            }
            setFeedback({ status: result.success ? 'SUCCESS' : 'ERROR', text: result.text })
        }
        html5QrcodeScanner.render(text => void handleRead(text), () => {})

        return () => {
            html5QrcodeScanner.clear().catch((error: unknown) => {
                console.error('Failed to clear html5QrcodeScanner. ', error)
            })
        }
    }, [qrcodeRegionId, qrboxSize, singleRead])

    return <div className="m-auto max-w-[300px]">
        <div id={qrcodeRegionId} />
        <ScanFeedback feedback={feedback} singleRead={singleRead} />
    </div>
}
