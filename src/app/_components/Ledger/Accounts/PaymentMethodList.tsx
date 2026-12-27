'use client'

import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { FilteredPaymentMethod } from '@/services/stripeCustomers/types'

const DeletePaymentMethodSubmitter = Submitter.fromCapability(
    { capability: stripeCustomerCapabilities.deleteSavedPaymentMethod },
    () => ({ methodName }: { methodName: string }) => <>
        <Form.SubmitError className="m-0 text-s" />
        <Form.UnstyledSubmitButton
            aria-label={`Fjern ${methodName}`}
            className="
                text-l text-base-content/80 justify-self-end size-[20px] bg-white border-none rounded-full cursor-pointer
                transition-[background] duration-500 flex justify-center items-center
                hover:bg-[color-mix(in_srgb,white,black_10%)]
            "
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil fjerne ${methodName}? Det må legges inn på nytt for å lagres igjen.`,
            }}
        >
            <FontAwesomeIcon icon={faXmark}/>
        </Form.UnstyledSubmitButton>
    </>,
)

type Params = {
    userId: number,
    paymentMethods: FilteredPaymentMethod[],
}

export default function PaymentMethodList({ userId, paymentMethods }: Params) {
    const displayPaymentMethod = ({ type, card }: FilteredPaymentMethod) => {
        switch (type) {
            case 'card':
                return <span className="flex flex-wrap gap-2">
                    <span>{card?.brand?.toUpperCase()}</span>
                    <span>**** **** **** {card?.last4}</span>
                    <span>(utløper {card?.exp_month}/{card?.exp_year})</span>
                </span>
            default:
                return <span className="flex flex-wrap gap-2">{type.toUpperCase()}</span>
        }
    }

    return (
        <ul className="list-none">
            {paymentMethods.length > 0 ? paymentMethods.map((method) => (
                <li key={method.id} className="
                    flex items-center justify-between gap-4 rounded-round border-2 border-solid border-base-300 my-2 p-4
                    text-l
                ">
                    {displayPaymentMethod(method)}
                    <Form.Form
                        submitter={Submitter.bind(DeletePaymentMethodSubmitter, {
                            params: { userId, paymentMethodId: method.id },
                            authorizerData: { userId },
                        })}
                        props={{ methodName: nameOf(method) }}
                        submitButton={false}
                        refreshOnSuccess
                        className="flex items-center gap-4 w-auto!"
                    />
                </li>
            )) : <li><em>Du har ingen lagrede betalingskort.</em></li>}
        </ul>
    )
}

function nameOf({ type, card }: FilteredPaymentMethod) {
    return card ? `kortet ${card.brand.toUpperCase()} ${card.last4}` : type.toUpperCase()
}
