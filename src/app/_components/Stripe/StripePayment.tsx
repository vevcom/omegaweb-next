import { texts } from './texts'
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import React, { useImperativeHandle } from 'react'
import type { LanguageText } from '@/lib/languages'

export type StripePaymentRef = {
    submit: () => Promise<LanguageText | null>;
    confirmPayment: (clientSecret: string) => Promise<LanguageText | null>;
    confirmSetup: (clientSecret: string) => Promise<LanguageText | null>;
}

type Props = {
    ref?: React.Ref<StripePaymentRef>,
}

export default function StripePayment({ ref }: Props) {
    const stripe = useStripe()
    const elements = useElements()

    useImperativeHandle(ref, () => ({
        submit: async () => {
            if (!stripe || !elements) return texts.notReady

            const { error } = await elements.submit()

            if (error) return error.message || texts.notSubmitted

            return null
        },
        confirmPayment: async (clientSecret: string) => {
            if (!stripe || !elements) return texts.notReady

            const { error } = await stripe.confirmPayment({
                clientSecret,
                elements,
                confirmParams: {
                    return_url: window.location.href,
                },
                // Cards are confirmed without leaving the page, so the caller can wait for the
                // payment to be recorded before refreshing.
                redirect: 'if_required',
            })

            if (error) return error.message || texts.notConfirmed

            return null
        },
        confirmSetup: async (clientSecret: string) => {
            if (!stripe || !elements) return texts.notReady

            const { error } = await stripe.confirmSetup({
                clientSecret,
                elements,
                confirmParams: {
                    return_url: window.location.href,
                },
            })

            if (error) return error.message || texts.notSaved

            return null
        }
    }))

    return <PaymentElement />
}
