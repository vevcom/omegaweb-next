'use client'
import { lockerPathOfQrCode } from './lockerQrCode'
import { texts } from './texts'
import { usePickText } from '#pickText'
import QrCodeReader from '@/components/QrCodeReader/QrCodeReader'
import { ScanHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import useSiteRouter from '@/hooks/useSiteRouter'

/**
 * Opens the camera in a pop-up and goes to the locker whose QR code is held in front of it.
 */
export default function LockerScanner() {
    const pickText = usePickText()
    const router = useSiteRouter()

    return (
        <ScanHeaderItemPopUp popUpKey="scan_locker_qr_code">
            <div className="
                flex flex-col gap-2 min-w-[min(360px,80vw)]
                [&>h2]:text-center
            ">
                <h2>{pickText(texts.scanTheCode)}</h2>
                <QrCodeReader
                    singleRead
                    qrboxSize={250}
                    onScan={text => {
                        const path = lockerPathOfQrCode(text, window.location.origin)
                        if (!path) {
                            return { success: false, text: pickText(texts.codeIsOfNoLocker) }
                        }
                        router.push(path)
                        return { success: true, text: pickText(texts.lockerFound) }
                    }}
                />
            </div>
        </ScanHeaderItemPopUp>
    )
}
