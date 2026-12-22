import { ResolveManualReviewSubmitter } from './ManualReviewSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export default function ResolveManualReviewForm({ reviewId }: { reviewId: number }) {
    return (
        <Form.Form
            submitter={Submitter.bind(ResolveManualReviewSubmitter, { params: { reviewId } })}
            submitText="Løs"
            refreshOnSuccess
        />
    )
}
