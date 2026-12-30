'use client'

import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import StripePayment from '@/components/Stripe/StripePayment'
import StripeProvider from '@/components/Stripe/StripeProvider'
import { stripeCustomerCapabilities } from '@/capabilities/stripeCustomers/capabilities'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import type { Awaitable } from '@/lib/awaitable'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'

const AddPaymentMethodSubmitter = Submitter.fromCapability(
    { capability: stripeCustomerCapabilities.createSetupIntent },
    ({ Step }) => <CardSetup Step={Step} />,
)

type PropTypes = {
    userId: number,
}

export default function PaymentMethodModal({ userId }: PropTypes) {
    const addOfUser = Submitter.bind(AddPaymentMethodSubmitter, { authorizerData: { userId } })

    return (
        <Form.Allowed submitter={addOfUser}>
            <PopUp
                popUpKey="PaymentMethodModal"
                modal={false}
                customShowButton={(open) => <Button onClick={open} className="self-start">Legg til bankkort</Button>}
            >
                <h3>Legg til bankkort</h3>
                <div className="w-[min(500px,calc(100svw-3rem))]">
                    <Form.Form
                        submitter={Submitter.bind(addOfUser, { params: { userId } })}
                        submitText="Legg til bankkort"
                    />
                </div>
            </PopUp>
        </Form.Allowed>
    )
}

type SetupSteps = {
    beforeSave: () => Awaitable<string | void>,
    afterSave: (result: { setupIntentClientSecret: string }) => Awaitable<string | void>,
}

function CardSetup({ Step }: { Step: (props: SetupSteps) => ReactNode }) {
    const element = useRef<StripePaymentRef>(null)

    return <>
        <Step beforeSave={submitElement} afterSave={confirmSetup} />
        <Form.Text>
            <StripeProvider mode="setup">
                <StripePayment ref={element} />
            </StripeProvider>
        </Form.Text>
    </>

    // Stripe's submit is called before anything is awaited, so it runs in the press that submitted.
    async function submitElement() {
        if (!element.current) return 'Noe gikk galt da Stripe skulle lastes inn.'
        const refusal = await element.current.submit()
        return refusal ?? undefined
    }

    async function confirmSetup({ setupIntentClientSecret }: { setupIntentClientSecret: string }) {
        if (!element.current) return 'Noe gikk galt da Stripe skulle lastes inn.'
        const refusal = await element.current.confirmSetup(setupIntentClientSecret)
        return refusal ?? undefined
    }
}
