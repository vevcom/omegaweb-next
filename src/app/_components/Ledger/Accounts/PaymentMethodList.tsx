'use client'

import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SimpleTable from '@/components/Table/SimpleTable'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import type { FilteredPaymentMethod } from '@/services/stripeCustomers/types'

const DeletePaymentMethodSubmitter = Submitter.fromCapability(
    { capability: stripeCustomerCapabilities.deleteSavedPaymentMethod },
    () => ({ methodName }: { methodName: string }) => <>
        <Form.SubmitButton.Icon.Delete
            label={`Slett ${methodName}`}
            confirmation={`Er du sikker på at du vil slette ${methodName}? Det må legges inn på nytt for å lagres igjen.`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

type Params = {
    userId: number,
    paymentMethods: FilteredPaymentMethod[],
}

export default function PaymentMethodList({ userId, paymentMethods }: Params) {
    if (paymentMethods.length === 0) return <p><em>Du har ingen lagrede betalingskort.</em></p>

    return <SimpleTable
        header={['Kort', 'Utløper', 'Slett']}
        body={paymentMethods.map(method => [
            method.card ? <span key={method.id} className="flex flex-wrap gap-x-2">
                <span>{method.card.brand.toUpperCase()}</span>
                <span>**** **** **** {method.card.last4}</span>
            </span> : method.type.toUpperCase(),
            method.card && `${method.card.exp_month}/${method.card.exp_year}`,
            <Form.Form
                key={method.id}
                submitter={Submitter.bind(DeletePaymentMethodSubmitter, {
                    params: { userId, paymentMethodId: method.id },
                    authorizerData: { userId },
                })}
                props={{ methodName: nameOf(method) }}
                submitButton={false}
                refreshOnSuccess
                className="w-fit!"
            />,
        ])}
    />
}

function nameOf({ type, card }: FilteredPaymentMethod) {
    return card ? `kortet ${card.brand.toUpperCase()} ${card.last4}` : type.toUpperCase()
}
