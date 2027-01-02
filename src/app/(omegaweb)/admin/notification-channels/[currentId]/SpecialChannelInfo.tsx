import ChannelAccess from '@/app/(omegaweb)/admin/notification-channels/ChannelAccess'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import type { ChannelWithAccess } from '@/services/notifications/channels/types'

/** A special channel as its config has it. It is the code's, so there is nothing to edit here. */
export default function SpecialChannelInfo({ channel }: { channel: ChannelWithAccess }) {
    const methods = notificationMethodsArray
        .filter(method => channel.availableMethods[method])
        .map(method => notificationMethodsDisplayMap[method])

    return (
        <PageWrapper>
            <div className="
                flex flex-col gap-2
                [&>p]:[font-weight:lighter]
            ">
                <p>Spesiell kanal: {channel.special ?? channel.eventKind}</p>
                <p>
                    Kanalen brukes av koden og er gitt av oppsettet. Den kan ikke endres eller sendes i herfra,
                    men kanaler laget her kan legges under den.
                </p>
                <p>Beskrivelse: {channel.description || '—'}</p>
                <p>Tilgjengelige metoder: {methods.length ? methods.join(', ') : 'ingen'}</p>
                <p>Hvem har tilgang: <ChannelAccess access={channel.access} /></p>
            </div>
        </PageWrapper>
    )
}
