import { DisconnectStudentCardSubmitter } from '@/components/User/disconnectStudentCardSubmitter'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

const disconnectWarning = 'Er du sikker på at du vil koble fra NTNU-kortet? ' +
    'Du kan ikke handle i Kiogeskabet før et kort er registrert på nytt.'

export default function DisconnectStudentCardButton({ userId }: { userId: number }) {
    return (
        <Form.Form
            submitter={Submitter.bind(DisconnectStudentCardSubmitter, {
                params: { id: userId },
                authorizerData: { userId },
            })}
            className="w-fit!"
            submitText="Koble fra kort"
            submitColor="error"
            confirmation={{ confirm: true, text: disconnectWarning }}
            refreshOnSuccess
        />
    )
}
