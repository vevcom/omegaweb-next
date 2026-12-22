'use client'
import { useAttendanceCounts } from './AttendanceCounts'
import OmegaIdReader from '@/components/OmegaId/Reader/OmegaIdReader'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import useAction from '@/hooks/capabilities/useAction'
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
    const { setCounts } = useAttendanceCounts()
    const registerAttendance = useAction(eventRegistrationCapabilities.registerAttendance, {
        authorizerData: { ...access, userId: registeredById },
    })

    return <div className="flex flex-col gap-2">
        <OmegaIdReader
            publicKey={omegaIdPublicKey}
            qrboxSize={300}
            successCallback={async (userId) => {
                const result = await registerAttendance.run({ params: { eventId, userId, registeredById } })

                if (!result.success) {
                    return {
                        success: false,
                        text: result.error
                            ? result.error.map(issue => issue.message).join('\n')
                            : 'Kunne ikke registrere oppmøte grunnet en ukjent feil.',
                    }
                }

                setCounts(result.data.counts)

                const { user, contact } = result.data.registration
                const name = user ? `${user.firstname} ${user.lastname}` : contact?.name ?? 'Ukjent'

                return {
                    success: true,
                    text: result.data.alreadyAttended
                        ? `${name} var allerede registrert`
                        : `${name} er registrert`,
                }
            }}
        />

        <p className="m-auto max-w-[460px] text-center text-base-content/80">
            Skann Omega-ID-en til de som kommer. Gjester uten Omega-ID, og rettelser, tar du i
            listen over påmeldte.
        </p>
    </div>
}
