'use client'
import { DestroyInterestGroupSubmitter, UpdateInterestGroupSubmitter } from './InterestGroupSubmitters'
import { Form } from '@/components/Form/Declared/Form'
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
 * settings icon. Whoever may destroy the group may update it, so the update's rule gates the pop-up.
 */
export default function InterestGroupSettings({
    interestGroupId,
    interestGroupName,
    groupId,
    pensioned,
}: PropTypes) {
    const popUpKey = `Update interest group ${interestGroupName}`

    return (
        <Form.Editable submitter={Submitter.bind(UpdateInterestGroupSubmitter, { authorizerData: { groupId, pensioned } })}>
            <SettingsHeaderItemPopUp scale={40} popUpKey={popUpKey}>
                <h2>Oppdater interessegruppe</h2>
                <Form.Form
                    submitter={Submitter.bind(UpdateInterestGroupSubmitter, {
                        params: { id: interestGroupId },
                        authorizerData: { groupId, pensioned },
                    })}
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
