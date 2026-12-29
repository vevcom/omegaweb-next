import { texts } from './texts'
import { DisconnectStudentCardSubmitter } from '@/components/User/disconnectStudentCardSubmitter'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

const { disconnectWarning } = texts

export default function DisconnectStudentCardButton({ userId }: { userId: number }) {
    return (
        <Form.Form
            submitter={Submitter.bind(DisconnectStudentCardSubmitter, {
                params: { id: userId },
                authorizerData: { userId },
            })}
            className="w-fit!"
            submitText={texts.disconnectCard}
            submitColor="error"
            confirmation={{ confirm: true, text: disconnectWarning }}
            refreshOnSuccess
        />
    )
}
