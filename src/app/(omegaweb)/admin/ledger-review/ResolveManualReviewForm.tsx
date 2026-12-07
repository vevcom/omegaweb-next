import { ResolveManualReviewSubmitter } from './ManualReviewSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'

export default function ResolveManualReviewForm({ reviewId }: { reviewId: number }) {
    return (
        <Form.Form
            submitter={Form.bind(ResolveManualReviewSubmitter, { params: { reviewId } })}
            submitText="Løs"
            refreshOnSuccess
        />
    )
}
