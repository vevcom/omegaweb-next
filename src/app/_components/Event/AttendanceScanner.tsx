'use client'
import { useAttendanceCounts } from './AttendanceCounts'
import { texts } from './texts'
import { usePickText } from '#pickText'
import OmegaIdReader from '@/components/OmegaId/Reader/OmegaIdReader'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import useSiteRouter from '@/hooks/useSiteRouter'
import { actionErrorText } from '@/services/actionError'
import { registrantName } from '@/services/events/registration/registrantName'
import type { EventAccess } from '@/services/events/types'

export default function AttendanceScanner({
    eventId,
    access,
    omegaIdPublicKey,
    registeredById,
}: {
    eventId: number,
    access: EventAccess,
    omegaIdPublicKey: string,
    registeredById: number,
}) {
    const pickText = usePickText()
    const { setCounts } = useAttendanceCounts()
    // The slots of the page are read on the server, so they show a scan once it is read again.
    const { refresh } = useSiteRouter()
    const registerAttendance = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(eventRegistrationClientCapabilities, 'registerAttendance'),
        { authorizerData: { ...access, userId: registeredById } },
    ))

    return <div className="flex flex-col gap-2">
        <OmegaIdReader
            publicKey={omegaIdPublicKey}
            qrboxSize={300}
            successCallback={async (userId) => {
                const result = await registerAttendance.run({ params: { eventId, userId, registeredById } })

                if (!result.success) {
                    return { success: false, text: actionErrorText(result, pickText) }
                }

                setCounts(result.data.counts)
                if (!result.data.alreadyAttended) refresh()

                const name = registrantName(result.data.registration)

                return {
                    success: true,
                    text: pickText(result.data.alreadyAttended ? texts.alreadyScanned(name) : texts.scanned(name)),
                }
            }}
        />

        <p className="m-auto max-w-[460px] text-center text-base-content/80">
            {pickText(texts.scanHint)}
        </p>
    </div>
}
