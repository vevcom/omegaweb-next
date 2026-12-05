import { CreateQuoteSubmitter } from './OmegaquoteSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

export default function CreateOmegaquoteForm({ userId }: { userId: number }) {
    return (
        <Form.Allowed submitter={CreateQuoteSubmitter} authorizerData={{ userId }}>
            <AddHeaderItemPopUp popUpKey="new_omega_quote">
                <Form.Form
                    submitter={CreateQuoteSubmitter}
                    params={{ userPosterId: userId }}
                    authorizerData={{ userId }}
                    title="Ny Omegaquote"
                    submitText="Legg til"
                    refreshOnSuccess
                    closePopUpOnSuccess="new_omega_quote"
                    className="w-[400px]"
                />
            </AddHeaderItemPopUp>
        </Form.Allowed>
    )
}
