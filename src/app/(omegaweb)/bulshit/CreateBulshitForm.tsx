import { CreateBulshitSubmitter } from './BulshitSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

type PropTypes = {
    bulshitPosterId: number
}

export default function CreateBulshitForm({ bulshitPosterId }: PropTypes) {
    const create = Submitter.bind(CreateBulshitSubmitter, { authorizerData: { userId: bulshitPosterId } })

    return (
        <Form.Allowed submitter={create}>
            <AddHeaderItemPopUp popUpKey="new_omega_bulshit">
                <Form.Form
                    submitter={Submitter.bind(create, { params: { bulshitPosterId } })}
                    title="Ny Bulshit"
                    submitText="Legg til"
                    refreshOnSuccess
                    closePopUpOnSuccess="new_omega_bulshit"
                    className="w-[400px]"
                />
            </AddHeaderItemPopUp>
        </Form.Allowed>
    )
}
