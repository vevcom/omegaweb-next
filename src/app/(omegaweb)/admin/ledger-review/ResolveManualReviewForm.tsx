import { ResolveManualReviewSubmitter } from './ManualReviewSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export default function ResolveManualReviewForm({ reviewId }: { reviewId: number }) {
    return (
        <Form.Form
            submitter={Submitter.bind(ResolveManualReviewSubmitter, { params: { reviewId } })}
            submitText={texts.resolve}
            refreshOnSuccess
        />
    )
}
