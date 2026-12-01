'use client'
import AdminSection from './AdminSection'
import { EventSetupField, EventSetupList, EventSetupShow, EventSetupValues } from './eventSetupSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import type { LedgerAccount } from '@/prisma-generated-pn-types'

type Account = Pick<LedgerAccount, 'id' | 'name'>

const accountName = (account: Account) => account.name ?? `Konto ${account.id}`

/** What each variant costs, and the account the event is paid into. */
export default function EventPaymentFields({ ledgerAccount, ledgerAccounts }: {
    /** The account the event is linked to now, if any. */
    ledgerAccount: Account | null,
    /** The group accounts the session may link the event to. */
    ledgerAccounts: Account[],
}) {
    // The linked account is offered also when the session may not link it, so the select keeps it.
    const accounts = ledgerAccount && !ledgerAccounts.some(account => account.id === ledgerAccount.id)
        ? [ledgerAccount, ...ledgerAccounts]
        : ledgerAccounts

    return <EventSetupValues of={['variants']}>{([variants = []]) => {
        if (variants.length === 0) {
            return <p className="m-0 text-base-content/80">
                Arrangementet har ikke påmelding, så det er ingenting å betale for.
            </p>
        }

        return <div className="flex flex-col gap-4 min-w-0 pb-4">
            <EventSetupList name="variants" className="flex flex-col gap-4">
                <VariantPayment />
            </EventSetupList>

            {variants.some(variant => variant.takesPayment) && (ledgerAccounts.length > 0
                ? <EventSetupField
                    kind="select"
                    name="ledgerAccountSelection"
                    label="Konto pengene går til"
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
                    {!ledgerAccount && <EventSetupField
                        kind="hidden"
                        name="ledgerAccountSelection"
                        label="Konto pengene går til"
                    />}
                </div>)}
        </div>
    }}</EventSetupValues>
}

function VariantPayment() {
    const { count } = Form.useRow()

    return <AdminSection>
        <EventSetupValues of={['variants.name']}>{([name]) => <EventSetupField
            kind="boolean"
            slider
            name="variants.takesPayment"
            label={count > 1 ? `${name} koster penger` : 'Påmeldingen koster penger'}
        />}</EventSetupValues>
        <EventSetupShow field="variants.takesPayment" is={true}>
            <div className="
                grid grid-cols-2 gap-x-4
                max-mobile:grid-cols-1
            ">
                <div className="col-span-full">
                    <EventSetupField
                        kind="number"
                        name="variants.price"
                        label="Pris i kroner"
                        min={0}
                        step={0.01}
                        required
                    />
                </div>
                <EventSetupField kind="date" name="variants.paymentStart" label="Betaling åpner" includeTime required />
                <EventSetupField kind="date" name="variants.paymentEnd" label="Betalingsfrist" includeTime required />
                <div className="col-span-full">
                    <EventSetupField
                        kind="boolean"
                        slider
                        name="variants.requeueUnpaidRegistrations"
                        label="Flytt ubetalte bakerst på ventelisten"
                    />
                </div>
            </div>
        </EventSetupShow>
    </AdminSection>
}
