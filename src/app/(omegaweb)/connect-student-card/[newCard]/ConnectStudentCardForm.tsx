import { ConnectStudentCardField, ConnectStudentCardSubmitter } from './connectStudentCardSubmitter'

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
        <ConnectStudentCardSubmitter
            params={{ id: userId }}
            authorizerData={{ userId }}
            defaultValues={{ studentCard }}
            submitText="Registrer kort"
            confirmation={{
                confirm: replacesCard,
                text: `Du har allerede registrert kortet ${currentStudentCard}. Vil du erstatte det?`,
            }}
        >
            <ConnectStudentCardField kind="hidden" name="studentCard" label="Studentkort" />
        </ConnectStudentCardSubmitter>
    )
}
