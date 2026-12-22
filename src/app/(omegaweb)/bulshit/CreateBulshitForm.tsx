import { CreateBulshitSubmitter } from './BulshitSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

type PropTypes = {
    bulshitPosterId: number
}

export default function CreateBulshitForm({ bulshitPosterId }: PropTypes) {
    return (
        <Form.Allowed submitter={Submitter.bind(CreateBulshitSubmitter, { authorizerData: { userId: bulshitPosterId } })}>
            <AddHeaderItemPopUp popUpKey="new_omega_bulshit">
                <Form.Form
                    submitter={Submitter.bind(CreateBulshitSubmitter, {
                        params: { bulshitPosterId },
                        authorizerData: { userId: bulshitPosterId },
                    })}
                    title="Ny Bulshit"
                    submitText="Legg til"
                    refreshOnSuccess
                    className="w-[400px]"
                />
            </AddHeaderItemPopUp>
        </Form.Allowed>
    )
}
