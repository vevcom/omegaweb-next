import { readEventPageAccess } from './readEventPageAccess'
import { eventRoutes } from '@/pageKits/events/routes'
import { eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import AttendanceScanner from '@/components/Event/AttendanceScanner'
import SlotAttendance from '@/components/Event/SlotAttendance'
import AttendanceCountsPill from '@/components/Event/AttendanceCountsPill'
import { AttendanceCountsProvider } from '@/components/Event/AttendanceCounts'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import BackLink from '@/components/HeaderItems/BackLink'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { omegaIdServerCapabilities } from '@/capabilities/omegaid/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { EventPagesConfig } from '@/pageKits/events/config'

/** Taking attendance at one event, rendered under `${path}/[nameAndId]/attendance` on both sites. */
export function eventAttendancePage(config: EventPagesConfig) {
    return serverPage({
        route: eventRoutes(config).event.attendance,
        // readAttendanceCounts is what keeps those not administrating the event off the page.
        operation: async ({ params, session }) => {
            if (!session.user) notFound()

            const event = await eventServerCapabilities.read({
                params: { id: params.nameAndId.id, kinds: config.kindsToShow },
            })

            const counts = await eventRegistrationServerCapabilities.readAttendanceCounts({
                params: { eventId: event.id },
            })

            const { access } = await readEventPageAccess(event)

            const slotted = event.variants.filter(variant => variant.registrationType === 'SLOTTED')
            const slotAttendance = await Promise.all(slotted.map(async variant => ({
                variant,
                attendance: await eventRegistrationServerCapabilities.readSlotAttendance({
                    params: { variantId: variant.id },
                }),
            })))

            const publicKey = await omegaIdServerCapabilities.readPublicKey({})

            return { event, counts, access, slotAttendance, publicKey, registeredById: session.user.id }
        },
        metadata: (data) => ({ title: `Oppmøte for ${data.event.name}` }),
        render: ({ data }) => (
            <AttendanceCountsProvider initialCounts={data.counts}>
                <PageWrapper headerItem={
                    <div className="flex justify-between items-center w-full gap-[1em]">
                        <BackLink
                            href={eventRoutesFrom(config, data.event).event(data.event).href}
                            label={data.event.name}
                        />
                        <AttendanceCountsPill />
                    </div>
                }>
                    <div className="flex flex-col gap-2 p-2 text-center">
                        <AttendanceScanner
                            eventId={data.event.id}
                            access={data.access}
                            omegaIdPublicKey={data.publicKey}
                            registeredById={data.registeredById}
                        />
                        {data.slotAttendance.map(({ variant, attendance }) => <SlotAttendance
                            key={variant.id}
                            variantId={variant.id}
                            title={data.event.variants.length > 1 ? `Tidsluker, ${variant.name}` : 'Tidsluker'}
                            attendance={attendance}
                            registeredById={data.registeredById}
                            access={data.access}
                        />)}
                    </div>
                </PageWrapper>
            </AttendanceCountsProvider>
        ),
    })
}
