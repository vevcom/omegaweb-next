'use client'
import Form from '@/components/Form/Form'
import TextInput from '@/components/UI/TextInput'
import useAuthorizer from '@/hooks/useAuthorizer'
import { displayAmount } from '@/lib/currency/convert'
import { displayDate } from '@/lib/dates/displayDate'
import { configureAction } from '@/services/configureAction'
import { cancelLedgerTransactionAction } from '@/services/ledger/transactions/actions'
import { transactionPurposeNames } from '@/services/ledger/transactions/constants'
import { refundLedgerTransactionAction } from '@/services/ledger/refunds/actions'
import { refundAuth } from '@/services/ledger/refunds/auth'
import { refundablePurposes } from '@/services/ledger/refunds/constants'
import { payerAccountIds } from '@/services/ledger/transactions/parties'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { LedgerTransactionPurpose, LedgerTransactionState, PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type Props = {
    transaction: ExpandedLedgerTransaction,
    accountId: number,
    capabilities: CapabilitiesJsObject<'canCancel' | 'canSeeFees'>,
}

// The relations are nullable, for example on transactions migrated from OmegaWeb Basic, so each
// title falls back to naming the purpose alone.
export const transactionTitles: Record<LedgerTransactionPurpose, (transaction: ExpandedLedgerTransaction) => string> = {
    SHOP_PURCHASE: transaction => (
        transaction.purchase ? `Kjøp i ${transaction.purchase.shop.name}` : transactionPurposeNames.SHOP_PURCHASE
    ),
    EVENT_PAYMENT: transaction => {
        const event = (
            transaction.eventRegistration?.quota?.variant ?? transaction.eventRegistration?.waitingListVariant
        )?.event
        return event ? `${transactionPurposeNames.EVENT_PAYMENT} til ${event.name}` : transactionPurposeNames.EVENT_PAYMENT
    },
    CABIN_BOOKING: transaction => (
        transaction.booking
            ? `${transactionPurposeNames.CABIN_BOOKING} ${displayDate(transaction.booking.start, false)} `
                + `– ${displayDate(transaction.booking.end, false)}`
            : transactionPurposeNames.CABIN_BOOKING
    ),
    DEPOSIT: () => transactionPurposeNames.DEPOSIT,
    PAYOUT: () => transactionPurposeNames.PAYOUT,
    REFUND: () => transactionPurposeNames.REFUND,
}

const transactionStateNames: Record<LedgerTransactionState, string> = {
    PENDING: 'Under behandling',
    SUCCEEDED: 'Fullført',
    FAILED: 'Feilet',
    CANCELED: 'Avbrutt',
}

/** The state as shown, where a refunded transaction says so, though it stays SUCCEEDED. */
export function displayTransactionState(transaction: ExpandedLedgerTransaction) {
    return transaction.refundOf ? 'Refundert' : transactionStateNames[transaction.state]
}

export const transactionDetailsPopUpKey = (transactionId: number) => `LedgerTransactionDetails${transactionId}`

const paymentProviderNames: Record<PaymentProvider, string> = {
    STRIPE: 'Bankkort',
    MANUAL: 'Manuell overføring',
}

function DetailRow({ label, value }: { label: string, value: ReactNode }) {
    return <div className="flex justify-between gap-2">
        <span className="text-base-content/80">{label}</span>
        <span className="text-base-content/80">{value}</span>
    </div>
}

export default function LedgerTransactionDetails({ transaction, accountId, capabilities }: Props) {
    const totalFunds = (
        transaction.ledgerEntries.reduce((sum, entry) => sum + Math.abs(entry.funds), 0)
        + Math.abs(transaction.payment?.funds ?? 0)
    ) / 2

    const accountEntry = transaction.ledgerEntries.find(entry => entry.ledgerAccountId === accountId)
    // Owning the account is the capability, and the account paying is what makes it apply here.
    const canRefund = useAuthorizer({ authorizer: refundAuth.refund }).authorized
        && transaction.state === 'SUCCEEDED' && !transaction.refundOf && refundablePurposes.includes(transaction.purpose)
    const canCancel = capabilities.canCancel.authorized && payerAccountIds(transaction).includes(accountId)
    // Through the quota the registration holds a place in, or the waiting list it has fallen back to.
    const registrationVariant = transaction.eventRegistration?.quota?.variant
        ?? transaction.eventRegistration?.waitingListVariant

    return <div className="w-[min(500px,90vw)] m-6 flex flex-col gap-2">
        <h3 className="text-base-content">{transactionTitles[transaction.purpose](transaction)}</h3>

        <DetailRow label="Dato" value={displayDate(transaction.createdAt)} />
        <DetailRow label="Status" value={displayTransactionState(transaction)} />
        <DetailRow label="Beløp" value={displayAmount(totalFunds, false)} />
        {accountEntry && <DetailRow label="Saldoendring" value={displayAmount(accountEntry.funds, false, true)} />}
        {capabilities.canSeeFees.authorized && accountEntry?.fees !== null && accountEntry?.fees !== undefined && (
            <DetailRow label="Gebyrendring" value={displayAmount(accountEntry.fees, false, true)} />
        )}
        {transaction.description && <DetailRow label="Kommentar" value={transaction.description} />}
        {transaction.reason && <DetailRow label="Årsak" value={transaction.reason} />}
        {transaction.refundOf && <DetailRow
            label="Refundert"
            value={`${displayDate(transaction.refundOf.createdAt)}: ${transaction.refundOf.reason}`}
        />}
        {transaction.payment && (
            <DetailRow
                label="Betalingsmetode"
                value={
                    transaction.payment.manualPayment?.bankAccountNumber
                        ? `${paymentProviderNames[transaction.payment.provider]} `
                            + `(${transaction.payment.manualPayment.bankAccountNumber})`
                        : paymentProviderNames[transaction.payment.provider]
                }
            />
        )}

        {transaction.purpose === 'CABIN_BOOKING' && transaction.booking && (
            <div className="
                mt-2 flex flex-col gap-2
                [&_h4]:m-0
            ">
                <h4>Hyttebooking</h4>
                <DetailRow
                    label="Periode"
                    value={
                        `${displayDate(transaction.booking.start, false)} `
                        + `– ${displayDate(transaction.booking.end, false)}`
                    }
                />
                <DetailRow label="Medlemmer" value={transaction.booking.numberOfMembers} />
                <DetailRow label="Ikke-medlemmer" value={transaction.booking.numberOfNonMembers} />
                <DetailRow label="Pris" value={displayAmount(transaction.booking.totalPrice, false)} />
                {transaction.booking.event && <DetailRow label="Arrangement" value={transaction.booking.event.name} />}
            </div>
        )}

        {transaction.purpose === 'EVENT_PAYMENT' && registrationVariant && (
            <div className="
                mt-2 flex flex-col gap-2
                [&_h4]:m-0
            ">
                <h4>Arrangement</h4>
                <DetailRow label="Navn" value={registrationVariant.event.name} />
                <DetailRow label="Variant" value={registrationVariant.name} />
                <DetailRow label="Kvote" value={transaction.eventRegistration?.quota?.name ?? 'På ventelisten'} />
                {registrationVariant.event.location && (
                    <DetailRow label="Sted" value={registrationVariant.event.location} />
                )}
                <DetailRow
                    label="Tidspunkt"
                    value={
                        `${displayDate(registrationVariant.event.eventStart)} `
                        + `– ${displayDate(registrationVariant.event.eventEnd)}`
                    }
                />
            </div>
        )}

        {transaction.purpose === 'SHOP_PURCHASE' && transaction.purchase && (
            <div className="
                mt-2 flex flex-col gap-2
                [&_h4]:m-0
            ">
                <h4>Kjøp</h4>
                <DetailRow label="Butikk" value={transaction.purchase.shop.name} />
                <ul className="m-0 pl-6">
                    {transaction.purchase.PurchaseProduct.map(purchaseProduct => (
                        <li key={purchaseProduct.productId}>
                            {purchaseProduct.quantity}x {purchaseProduct.product.name} — {
                                displayAmount(purchaseProduct.price * purchaseProduct.quantity, false)
                            }
                        </li>
                    ))}
                </ul>
            </div>
        )}

        {transaction.state === 'PENDING' && canCancel && (
            <Form
                submitText="Avbryt betaling"
                submitColor="red"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil avbryte denne betalingen?',
                }}
                action={configureAction(cancelLedgerTransactionAction, {
                    params: { id: transaction.id },
                })}
            />
        )}

        {canRefund && (
            <Form
                submitText="Refunder"
                submitColor="red"
                confirmation={{
                    confirm: true,
                    text: 'Hele beløpet settes inn på kontoen til den som betalte, også det som ble betalt med kort. '
                        + 'Det som ble betalt regnes da som ubetalt: en hyttebooking holder ikke lenger på datoene, '
                        + 'og en påmelding kan miste plassen til noen på ventelisten. '
                        + 'Det kan ikke angres. Vil du refundere?',
                }}
                refreshOnSuccess
                closePopUpOnSuccess={transactionDetailsPopUpKey(transaction.id)}
                action={configureAction(refundLedgerTransactionAction, { params: { id: transaction.id } })}
            >
                <TextInput name="reason" label="Årsak" required />
            </Form>
        )}
    </div>
}
