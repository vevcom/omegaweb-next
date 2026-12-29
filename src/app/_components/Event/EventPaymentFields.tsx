'use client'
import AdminSection from './AdminSection'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { LedgerAccount } from '@/prisma-generated-pn-types'

type Account = Pick<LedgerAccount, 'id' | 'name'>

const accountName = (account: Account) => account.name ?? `Konto ${account.id}`

/** What each variant costs, and the account the event is paid into. */
export default function EventPaymentFields({ members, props: { event, ledgerAccounts } }: EventSetupBody) {
    const pickText = usePickText()
    const { Field, List, Values } = members
    const { ledgerAccount } = event
    // The linked account is offered also when the session may not link it, so the select keeps it.
    const accounts = ledgerAccount && !ledgerAccounts.some(account => account.id === ledgerAccount.id)
        ? [ledgerAccount, ...ledgerAccounts]
        : ledgerAccounts

    return <Values of={['variants']}>{([variants = []]) => {
        if (variants.length === 0) {
            return <p className="m-0 text-base-content/80">
                {pickText(texts.nothingToPay)}
            </p>
        }

        return <div className="flex flex-col gap-4 min-w-0 pb-4">
            <List name="variants" className="flex flex-col gap-4">
                <VariantPayment members={members} />
            </List>

            {variants.some(variant => variant.takesPayment) && (ledgerAccounts.length > 0
                ? <Field
                    kind="select"
                    name="ledgerAccountSelection"
                    label={texts.accountPaidInto}
                    options={[
                        { value: null, label: 'Velg konto' },
                        ...accounts.map(account => ({ value: account.id, label: accountName(account) })),
                    ]}
                />
                : <div>
                    <p className="m-0 text-base-content/80">
                        {ledgerAccount
                            ? `Betalingene går til kontoen ${accountName(ledgerAccount)}.`
                            : 'Du har ingen gruppekontoer å knytte arrangementet til.'}
                    </p>
                    {/* Where the check of the account is shown, since there is none to pick. */}
                    {!ledgerAccount && <Field
                        kind="hidden"
                        name="ledgerAccountSelection"
                        label={texts.accountPaidInto}
                    />}
                </div>)}
        </div>
    }}</Values>
}

function VariantPayment({ members: { Field, Show, Values } }: { members: EventSetupBody['members'] }) {
    const { count } = Form.useRow()

    return <AdminSection>
        <Values of={['variants.name']}>{([name]) => <Field
            kind="boolean"
            slider
            name="variants.takesPayment"
            label={count > 1 ? texts.variantCostsMoney(name ?? '') : texts.registrationCostsMoney}
        />}</Values>
        <Show field="variants.takesPayment" is={true}>
            <div className="
                grid grid-cols-2 gap-x-4
                max-mobile:grid-cols-1
            ">
                <div className="col-span-full">
                    <Field
                        kind="number"
                        name="variants.price"
                        label={texts.priceInKroner}
                        min={0}
                        step={0.01}
                        required
                    />
                </div>
                <Field kind="date" name="variants.paymentStart" label={texts.paymentOpens} includeTime required />
                <Field kind="date" name="variants.paymentEnd" label={texts.paymentDeadline} includeTime required />
                <div className="col-span-full">
                    <Field
                        kind="boolean"
                        slider
                        name="variants.requeueUnpaidRegistrations"
                        label={texts.requeueUnpaid}
                    />
                </div>
            </div>
        </Show>
    </AdminSection>
}
