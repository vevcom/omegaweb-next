'use client'
import { texts } from './texts'
import useTransactionNames from './useTransactionNames'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { displayAmount } from '@/lib/currency/convert'
import { displayDate } from '@/lib/dates/displayDate'
import { ledgerAccountClientCapabilities } from '@/capabilities/ledger/accounts/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'
import useAllowed from '@/hooks/capabilities/useAllowed'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'
import type { LanguageText } from '@/lib/languages'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

const CancelLedgerTransactionSubmitter = Submitter.fromCapability({
    capability: ledgerTransactionCapabilities.cancelOwn,
})

type Props = {
    transaction: ExpandedLedgerTransaction,
    accountId: number,
}

const paymentProviderNames: Record<PaymentProvider, LanguageText> = {
    STRIPE: texts.bankCard,
    MANUAL: texts.manualTransfer,
}

function DetailRow({ label, value }: { label: LanguageText, value: LanguageText | ReactNode }) {
    const pickText = usePickText()

    return <div className="flex justify-between gap-2">
        <span className="text-base-content/80">{pickText(label)}</span>
        <span className="text-base-content/80">{pickText(value)}</span>
    </div>
}

export default function LedgerTransactionDetails({ transaction, accountId }: Props) {
    const allowed = useAllowed({ viewFees: ClientCapabilities.under(ledgerAccountClientCapabilities, 'readPage') })
    const pickText = usePickText()
    const { transactionPurposeNames, transactionStateNames } = useTransactionNames()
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

        <DetailRow label={texts.date} value={displayDate(transaction.createdAt)} />
        <DetailRow label={texts.status} value={transactionStateNames[transaction.state]} />
        <DetailRow label={texts.amount} value={displayAmount(totalFunds, false)} />
        {accountEntry && <DetailRow label={texts.balanceChange} value={displayAmount(accountEntry.funds, false, true)} />}
        {allowed.viewFees.authorized && accountEntry?.fees !== null && accountEntry?.fees !== undefined && (
            <DetailRow label={texts.feeChange} value={displayAmount(accountEntry.fees, false, true)} />
        )}
        {transaction.description && <DetailRow label={texts.description} value={transaction.description} />}
        {transaction.reason && <DetailRow label={texts.reason} value={transaction.reason} />}
        {transaction.payment && (
            <DetailRow
                label={texts.paymentMethod}
                value={
                    transaction.payment.manualPayment?.bankAccountNumber
                        ? `${pickText(paymentProviderNames[transaction.payment.provider])} `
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
                <h4>{pickText(texts.cabinBooking)}</h4>
                <DetailRow
                    label={texts.period}
                    value={
                        `${displayDate(transaction.booking.start, false)} `
                        + `– ${displayDate(transaction.booking.end, false)}`
                    }
                />
                <DetailRow label={texts.members} value={transaction.booking.numberOfMembers} />
                <DetailRow label={texts.nonMembers} value={transaction.booking.numberOfNonMembers} />
                <DetailRow label={texts.price} value={displayAmount(transaction.booking.totalPrice, false)} />
                {transaction.booking.event && <DetailRow label={texts.event} value={transaction.booking.event.name} />}
            </div>
        )}

        {transaction.purpose === 'EVENT_PAYMENT' && registrationVariant && (
            <div className="
                mt-2 flex flex-col gap-2
                [&_h4]:m-0
            ">
                <h4>{pickText(texts.event)}</h4>
                <DetailRow label={texts.name} value={registrationVariant.event.name} />
                <DetailRow label={texts.variant} value={registrationVariant.name} />
                <DetailRow label={texts.quota} value={transaction.eventRegistration?.quota?.name ?? texts.onWaitingList} />
                {registrationVariant.event.location && (
                    <DetailRow label={texts.location} value={registrationVariant.event.location} />
                )}
                <DetailRow
                    label={texts.time}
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
                <h4>{pickText(texts.purchase)}</h4>
                <DetailRow label={texts.shop} value={transaction.purchase.shop.name} />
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
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil avbryte denne betalingen?',
                }}
            />
        )}
    </div>
}
