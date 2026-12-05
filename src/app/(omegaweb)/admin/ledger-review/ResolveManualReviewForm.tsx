import { ResolveManualReviewSubmitter } from './ManualReviewSubmitters'
import { Form } from '@/components/Form/Declared/Form'

export default function ResolveManualReviewForm({ reviewId }: { reviewId: number }) {
    return (
        <Form.Form submitter={ResolveManualReviewSubmitter} params={{ reviewId }} submitText="Løs" refreshOnSuccess />
    )
}
