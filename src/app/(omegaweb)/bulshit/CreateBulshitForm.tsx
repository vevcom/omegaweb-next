import { CreateBulshitAllowed, CreateBulshitField, CreateBulshitSubmitter } from './bulshitSubmitters'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

type PropTypes = {
    bulshitPosterId: number
}

export default function CreateBulshitForm({ bulshitPosterId }: PropTypes) {
    return (
        <CreateBulshitAllowed authorizerData={{ userId: bulshitPosterId }}>
            <AddHeaderItemPopUp popUpKey="new_omega_bulshit">
                <CreateBulshitSubmitter
                    params={{ bulshitPosterId }}
                    authorizerData={{ userId: bulshitPosterId }}
                    title="Ny Bulshit"
                    submitText="Legg til"
                    refreshOnSuccess
                    className="w-[400px]"
                >
                    <CreateBulshitField
                        kind="text"
                        name="quote"
                        label="Bulshit"
                        placeholder="Bulshit"
                        className="h-[100px] max-h-[300px]"
                    />
                </CreateBulshitSubmitter>
            </AddHeaderItemPopUp>
        </CreateBulshitAllowed>
    )
}
