'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { manualReviewCapabilities } from '@/capabilities/ledger/transactions/manualReviews/capabilities'

export const ResolveManualReviewSubmitter = Form.Submitter({
    capability: manualReviewCapabilities.resolve,
}, ({ Field }) => <Field kind="text" name="resolutionDescription" label="Hva ble gjort?" />)
