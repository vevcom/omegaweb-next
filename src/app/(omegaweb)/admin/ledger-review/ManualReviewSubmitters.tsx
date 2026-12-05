'use client'
import { Form } from '@/components/Form/Declared/Form'
import { manualReviewCapabilities } from '@/capabilities/ledger/transactions/manualReviews/capabilities'

export const ResolveManualReviewSubmitter = Form.NewSubmitter({
    capability: manualReviewCapabilities.resolve,
}, ({ Field }) => <Field kind="text" name="resolutionDescription" label="Hva ble gjort?" />)
