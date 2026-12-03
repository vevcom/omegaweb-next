'use client'
import {
    DestroyInterestGroupSubmitter,
    UpdateInterestGroupEditable,
    UpdateInterestGroupField,
    UpdateInterestGroupSubmitter,
} from './interestGroupSubmitters'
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
        <UpdateInterestGroupEditable authorizerData={{ groupId, pensioned }}>
            <SettingsHeaderItemPopUp scale={40} popUpKey={popUpKey}>
                <h2>Oppdater interessegruppe</h2>
                <UpdateInterestGroupSubmitter
                    params={{ id: interestGroupId }}
                    authorizerData={{ groupId, pensioned }}
                    defaultValues={{ name: interestGroupName }}
                    refreshOnSuccess
                    closePopUpOnSuccess={popUpKey}
                    submitText="Endre"
                >
                    <UpdateInterestGroupField kind="string" name="name" label="Navn" />
                </UpdateInterestGroupSubmitter>
                <DestroyInterestGroupSubmitter
                    params={{ id: interestGroupId }}
                    authorizerData={{ pensioned }}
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
        </UpdateInterestGroupEditable>
    )
}
