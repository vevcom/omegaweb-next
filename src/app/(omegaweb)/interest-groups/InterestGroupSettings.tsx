'use client'
import { DestroyInterestGroupSubmitter, UpdateInterestGroupSubmitter } from './InterestGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

type PropTypes = {
    interestGroupId: number
    interestGroupName: string
    groupId: number
    pensioned: boolean
}

/**
 * Same gate as the CMS editors: only surfaces once edit mode is on, instead of an always-visible
 * settings icon. Whoever may destroy the group may update it, so the update's authorizer gates the pop-up.
 */
export default function InterestGroupSettings({
    interestGroupId,
    interestGroupName,
    groupId,
    pensioned,
}: PropTypes) {
    const popUpKey = `Update interest group ${interestGroupName}`
    const update = Submitter.bind(UpdateInterestGroupSubmitter, { authorizerData: { groupId, pensioned } })

    return (
        <Form.Editable submitter={update}>
            <SettingsHeaderItemPopUp
                scale={40}
                popUpKey={popUpKey}
                ariaLabel={`Innstillinger for ${interestGroupName}`}
            >
                <h2>Oppdater interessegruppe</h2>
                <Form.Form
                    submitter={Submitter.bind(update, { params: { id: interestGroupId } })}
                    defaultValues={{ name: interestGroupName }}
                    refreshOnSuccess
                    closePopUpOnSuccess={popUpKey}
                    submitText="Endre"
                />
                <Form.Form
                    submitter={Submitter.bind(DestroyInterestGroupSubmitter, {
                        params: { id: interestGroupId },
                        authorizerData: { pensioned },
                    })}
                    refreshOnSuccess
                    closePopUpOnSuccess={popUpKey}
                    submitText="Slett"
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text: `Er du sikker på at du vil slette ${interestGroupName}?`
                    }}
                />
            </SettingsHeaderItemPopUp>
        </Form.Editable>
    )
}
