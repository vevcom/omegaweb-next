'use client'

import { texts } from './texts'
import { usePickText } from '#pickText'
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
import type { LanguageText } from '@/lib/languages'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'

const AddPaymentMethodSubmitter = Submitter.fromCapability(
    { capability: stripeCustomerCapabilities.createSetupIntent },
    ({ Step }) => <CardSetup Step={Step} />,
)

type PropTypes = {
    userId: number,
}

export default function PaymentMethodModal({ userId }: PropTypes) {
    const pickText = usePickText()
    const addOfUser = Submitter.bind(AddPaymentMethodSubmitter, { authorizerData: { userId } })

    return (
        <Form.Allowed submitter={addOfUser}>
            <PopUp
                popUpKey="PaymentMethodModal"
                customShowButton={(open) => <Button onClick={open} className="self-start">{texts.addBankCard}</Button>}
            >
                <h3>{pickText(texts.addBankCard)}</h3>
                <div className="w-[min(500px,calc(100svw-3rem))]">
                    <Form.Form
                        submitter={Submitter.bind(addOfUser, { params: { userId } })}
                        submitText={texts.addBankCard}
                    />
                </div>
            </PopUp>
        </Form.Allowed>
    )
}

type SetupSteps = {
    beforeSave: () => Awaitable<LanguageText | void>,
    afterSave: (result: { setupIntentClientSecret: string }) => Awaitable<LanguageText | void>,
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
        if (!element.current) return texts.stripeNotLoaded
        const refusal = await element.current.submit()
        return refusal ?? undefined
    }

    async function confirmSetup({ setupIntentClientSecret }: { setupIntentClientSecret: string }) {
        if (!element.current) return texts.stripeNotLoaded
        const refusal = await element.current.confirmSetup(setupIntentClientSecret)
        return refusal ?? undefined
    }
}
