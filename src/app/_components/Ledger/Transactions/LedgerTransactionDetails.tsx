'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { displayAmount } from '@/lib/currency/convert'
import { displayDate } from '@/lib/dates/displayDate'
import { ledgerAccountClientCapabilities } from '@/capabilities/ledger/accounts/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'
import useAllowed from '@/hooks/capabilities/useAllowed'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'
import type { LedgerTransactionPurpose, LedgerTransactionState, PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'

const CancelLedgerTransactionSubmitter = Submitter.fromCapability({
    capability: ledgerTransactionCapabilities.cancelOwn,
})

type Props = {
    transaction: ExpandedLedgerTransaction,
    accountId: number,
    popUpKey: PopUpKeyType,
}

export const transactionPurposeNames: Record<LedgerTransactionPurpose, string> = {
    SHOP_PURCHASE: 'Kjøp i butikk (for eksempel Kiogeskabet)',
    EVENT_PAYMENT: 'Arrangementsbetaling',
    CABIN_BOOKING: 'Hyttebooking',
    DEPOSIT: 'Innskudd',
    PAYOUT: 'Utbetaling',
    REFUND: 'Refusjon',
}

export const transactionStateNames: Record<LedgerTransactionState, string> = {
    PENDING: 'Under behandling',
    SUCCEEDED: 'Fullført',
    FAILED: 'Feilet',
    CANCELED: 'Avbrutt',
}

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

export default function LedgerTransactionDetails({ transaction, accountId, popUpKey }: Props) {
    const allowed = useAllowed({ viewFees: ClientCapabilities.under(ledgerAccountClientCapabilities, 'readPage') })
    const totalFunds = (
        transaction.ledgerEntries.reduce((sum, entry) => sum + Math.abs(entry.funds), 0)
        + Math.abs(transaction.payment?.funds ?? 0)
    ) / 2

    const accountEntry = transaction.ledgerEntries.find(entry => entry.ledgerAccountId === accountId)
    // Through the quota the registration holds a place in, or the waiting list it has fallen back to.
    const registrationVariant = transaction.eventRegistration?.quota?.variant
        ?? transaction.eventRegistration?.waitingListVariant

    return <div className="w-[min(500px,90vw)] m-6 flex flex-col gap-2">
        <h3 className="text-base-content">{transactionPurposeNames[transaction.purpose]}</h3>

        <DetailRow label="Dato" value={displayDate(transaction.createdAt)} />
        <DetailRow label="Status" value={transactionStateNames[transaction.state]} />
        <DetailRow label="Beløp" value={displayAmount(totalFunds, false)} />
        {accountEntry && <DetailRow label="Saldoendring" value={displayAmount(accountEntry.funds, false, true)} />}
        {allowed.viewFees.authorized && accountEntry?.fees !== null && accountEntry?.fees !== undefined && (
            <DetailRow label="Gebyrendring" value={displayAmount(accountEntry.fees, false, true)} />
        )}
        {transaction.description && <DetailRow label="Beskrivelse" value={transaction.description} />}
        {transaction.reason && <DetailRow label="Årsak" value={transaction.reason} />}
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

        {transaction.state === 'PENDING' && (
            <Form.Form
                submitter={Submitter.bind(CancelLedgerTransactionSubmitter, { params: { id: transaction.id } })}
                submitText="Avbryt betaling"
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil avbryte denne betalingen?',
                }}
            />
        )}
    </div>
}
