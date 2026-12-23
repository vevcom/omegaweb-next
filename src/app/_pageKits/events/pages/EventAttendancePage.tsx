import { readEventPageAccess } from './readEventPageAccess'
import { eventLinks } from '@/pageKits/events/links'
import AttendanceScanner from '@/components/Event/AttendanceScanner'
import AttendanceCountsPill from '@/components/Event/AttendanceCountsPill'
import { AttendanceCountsProvider } from '@/components/Event/AttendanceCounts'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import BackLink from '@/components/HeaderItems/BackLink'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { omegaIdServerCapabilities } from '@/capabilities/omegaid/serverCapabilities'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { serverPage } from '@/app/ServerPage'
import { notFound } from 'next/navigation'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { PageOperationArgs } from '@/app/ServerPage'

/** Taking attendance at one event, rendered under `${path}/[nameAndId]/attendance` on both sites. */
export function eventAttendancePage(config: EventPagesConfig) {
    const links = eventLinks(config)
    return serverPage({
        // readAttendanceCounts is what keeps those not administrating the event off the page.
        operation: async ({ params, session }: PageOperationArgs<{ nameAndId: string }>) => {
            if (!session.user) notFound()

            const event = await eventServerCapabilities.read({
                params: { id: decodeVevenUriHandleError(params.nameAndId) },
            })

            // The pages are fixed to the events carrying the locked tag; one without it is not found under them.
            if (config.lockedTag && !event.tags.some(tag => tag.special === config.lockedTag)) notFound()

            const counts = await eventRegistrationServerCapabilities.readAttendanceCounts({
                params: { eventId: event.id },
            })

            const { access } = await readEventPageAccess(event)

            const publicKey = await omegaIdServerCapabilities.readPublicKey({})

            return { event, counts, access, publicKey, registeredById: session.user.id }
        },
        metadata: (data) => ({ title: `Oppmøte for ${data.event.name}` }),
        render: ({ data }) => (
            <AttendanceCountsProvider initialCounts={data.counts}>
                <PageWrapper headerItem={
                    <div className="flex justify-between items-center w-full gap-[1em]">
                        <BackLink href={links.event(data.event)} label={data.event.name} />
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
                    </div>
                </PageWrapper>
            </AttendanceCountsProvider>
        ),
    })
}
