import { ConnectStudentCardSubmitter } from './ConnectStudentCardSubmitter'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

/**
 * A bare link can bind any card to the clicking session, so ask before overwriting a card
 * the user has already registered.
 */
export default function ConnectStudentCardForm({
    studentCard,
    currentStudentCard,
    userId,
}: {
    studentCard: string,
    currentStudentCard: string | null,
    userId: number,
}) {
    const replacesCard = currentStudentCard !== null && currentStudentCard !== studentCard

    return (
        <Form.Form
            submitter={Submitter.bind(ConnectStudentCardSubmitter, { params: { id: userId }, authorizerData: { userId } })}
            defaultValues={{ studentCard }}
            submitText="Registrer kort"
            confirmation={{
                confirm: replacesCard,
                text: `Du har allerede registrert kortet ${currentStudentCard}. Vil du erstatte det?`,
            }}
        />
    )
}
