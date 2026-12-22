import { CreateQuoteSubmitter } from './OmegaquoteSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

export default function CreateOmegaquoteForm({ userId }: { userId: number }) {
    const create = Submitter.bind(CreateQuoteSubmitter, { authorizerData: { userId } })

    return (
        <Form.Allowed submitter={create}>
            <AddHeaderItemPopUp popUpKey="new_omega_quote">
                <Form.Form
                    submitter={Submitter.bind(create, { params: { userPosterId: userId } })}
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
