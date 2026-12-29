import { texts } from './texts'
import Card from '@/components/UI/Card'
import PickedText from '@/components/UI/PickedText'
import PaymentMethodList from '@/components/Ledger/Accounts/PaymentMethodList'
import PaymentMethodModal from '@/components/Ledger/Modals/PaymentMethodModal'
import DisconnectStudentCardButton from '@/components/Ledger/Accounts/DisconnectStudentCardButton'
import BooleanIndicator from '@/components/UI/BooleanIndicator'
import { componentWithSkeleton } from '@/app/componentWithSkeleton'
import type { FilteredPaymentMethod } from '@/services/stripeCustomers/types'

type Known = {
    userId: number,
}

type Read = {
    studentCard: string | null,
    savedPaymentMethods: FilteredPaymentMethod[],
}

/**
 * While it loads, the card is as it is for an owner with a student card and no saved bank card. A
 * block of a line and 2rem is a button, and the last one has the room a form keeps under its button.
 */
export const LedgerAccountPaymentMethods = componentWithSkeleton<Known, Read>(
    ({ userId, loaded, Skeleton, studentCard, savedPaymentMethods }) => (
        <Card>
            <h2><PickedText>{texts.paymentOptions}</PickedText></h2>
            <div className="flex flex-col gap-2">
                <h3>
                    <PickedText>{texts.bankCard}</PickedText>
                    {' '}{loaded && <BooleanIndicator value={savedPaymentMethods.length > 0} />}
                </h3>
                <p><PickedText>{texts.cardIsKeptAtStripe}</PickedText></p>
                {loaded ? <>
                    <PaymentMethodList userId={userId} paymentMethods={savedPaymentMethods} />
                    <PaymentMethodModal userId={userId} />
                </> : <>
                    <Skeleton className="h-lh w-64 text-s" />
                    <Skeleton className="m-2 h-[calc(1lh+2rem)] w-40 text-m" />
                </>}
            </div>
            <div className="flex flex-col gap-2 mt-6">
                <h3>
                    <PickedText>{texts.ntnuCard}</PickedText>
                    {' '}{loaded && <BooleanIndicator value={studentCard !== null} />}
                </h3>
                <p><PickedText>{texts.kiogeskabetNeedsCard}</PickedText></p>
                {loaded ? <>
                    <p>
                        <PickedText>{texts.cardNumber}</PickedText>
                        {' '}<strong>{studentCard ?? <PickedText>{texts.notRegistered}</PickedText>}</strong>
                    </p>
                    {studentCard !== null && <DisconnectStudentCardButton userId={userId} />}
                </> : <>
                    <Skeleton className="h-lh w-64 text-m" />
                    <Skeleton className="mb-[calc(1.15em+3px)] h-[calc(1lh+2rem)] w-40 text-m" />
                </>}
            </div>
        </Card>
    )
)
