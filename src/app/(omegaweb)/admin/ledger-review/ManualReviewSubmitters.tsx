'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualReviewCapabilities } from '@/capabilities/ledger/transactions/manualReviews/capabilities'

export const ResolveManualReviewSubmitter = Submitter.fromCapability({
    capability: manualReviewCapabilities.resolve,
}, ({ Field }) => <Field kind="text" name="resolutionDescription" label={texts.whatWasDone} />)
