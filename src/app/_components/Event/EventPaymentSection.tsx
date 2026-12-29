import EventInfoRow from './EventInfoRow'
import { EventSubSection } from './EventSection'
import { texts } from './texts'
import { usePickText } from '#pickText'
import CountDown from '@/components/CountDown/CountDown'
import DateDisplay from '@/components/Date/Date'
import EventPaymentModal from '@/components/Ledger/Modals/EventPaymentModal'
import { displayAmount } from '@/lib/currency/convert'
import { paymentStatus } from '@/services/events/registration/paymentStatus'
import { requeueNotice } from '@/services/events/registration/requeueNotice'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleCheck, faCircleExclamation } from '@fortawesome/free-solid-svg-icons'
import type { LanguageText } from '@/lib/languages'
import type { RequeueNotice } from '@/services/events/registration/requeueNotice'
import type { EventVariantSummary } from '@/services/events/types'
import type { EventRegistrationOfUser } from '@/services/events/registration/types'

const requeueNoticeText = {
    BEFORE_DEADLINE: texts.requeuedAfterDeadline,
    AFTER_DEADLINE: texts.requeuedNow,
} satisfies Record<RequeueNotice, LanguageText>

export default function EventPaymentSection({
    eventId,
    eventStart,
    variant,
    registration,
    userId,
    availableBalance,
    customerSessionClientSecret,
}: {
    eventId: number,
    eventStart: Date,
    variant: EventVariantSummary,
    /** The visitor's registration in the variant, with whether a payment is in effect for it. */
    registration: EventRegistrationOfUser | null,
    userId: number | null,
    availableBalance?: number,
    customerSessionClientSecret?: string,
}) {
    const pickText = usePickText()
    const { price, paymentStart, paymentEnd } = variant
    if (!variant.takesPayment || price === null || !paymentStart || !paymentEnd) return null

    const now = new Date()
    const deadline = registration?.paymentDeadline ?? paymentEnd
    const paymentOpen = paymentStart <= now && now <= deadline
    const status = paymentStatus(registration)
    const notice = requeueNotice({
        requeueUnpaidRegistrations: variant.requeueUnpaidRegistrations,
        status,
        deadline,
        paymentEnd,
        eventStart,
        registeredAt: registration?.createdAt ?? null,
        now,
    })

    return <EventSubSection title={texts.payment}>
        <EventInfoRow label={texts.price}>{displayAmount(price, false)}</EventInfoRow>
        <EventInfoRow label={texts.paymentStart}><DateDisplay date={paymentStart} includeSeconds={false} /></EventInfoRow>
        <EventInfoRow label={texts.paymentEnd}><DateDisplay date={deadline} includeSeconds={false} /></EventInfoRow>

        {status === 'PAID' && (
            <p className="
                m-0 flex items-center gap-2 text-l font-bold text-success
                [&>svg]:size-5
            ">
                <FontAwesomeIcon icon={faCircleCheck} />
                {pickText(texts.paid)}
            </p>
        )}
        {status === 'UNPAID' && <>
            <p className="
                m-0 flex items-center gap-2 text-l font-bold text-warning
                [&>svg]:size-5
            ">
                <FontAwesomeIcon icon={faCircleExclamation} />
                {pickText(texts.notPaid)}
            </p>
            {paymentOpen && userId !== null && (
                <EventPaymentModal
                    eventId={eventId}
                    variantId={variant.id}
                    userId={userId}
                    price={price}
                    availableBalance={availableBalance}
                    customerSessionClientSecret={customerSessionClientSecret}
                    triggerLabel={pickText(texts.payNow)}
                />
            )}
            {paymentStart > now && (
                <p className="m-0 text-base-content/80">Betaling åpner om <CountDown referenceDate={paymentStart} /></p>
            )}
            {deadline < now && (
                <p className="m-0 text-base-content/80">{pickText(texts.paymentOver)}</p>
            )}
        </>}
        {status === 'WAITING_LIST' && (
            <p className="m-0 text-base-content/80">{pickText(texts.paidOncePlaced)}</p>
        )}
        {status === 'NOT_REGISTERED' && (
            <p className="m-0 text-base-content/80">{pickText(texts.paidAfterRegistering)}</p>
        )}
        {notice && <p className="m-0 text-base-content/80">{pickText(requeueNoticeText[notice])}</p>}
    </EventSubSection>
}
