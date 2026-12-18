'use client'
import {
    DestroyInterestGroupSubmitter,
    UpdateInterestGroupField,
    UpdateInterestGroupSubmitter,
} from './interestGroupSubmitters'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import useEditMode from '@/hooks/useEditMode'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'

type PropTypes = {
    interestGroupId: number
    interestGroupName: string
    groupId: number
    pensioned: boolean
}

/**
 * Same gate as the CMS editors: only surfaces once edit mode is on, instead
 * of an always-visible settings icon.
 */
export default function InterestGroupSettings({
    interestGroupId,
    interestGroupName,
    groupId,
    pensioned,
}: PropTypes) {
    const editableUpdate = useEditMode({
        capability: interestGroupCapabilities.update,
        authorizerData: { groupId, pensioned },
    })
    const editableDestroy = useEditMode({ capability: interestGroupCapabilities.destroy, authorizerData: { pensioned } })

    if (!editableUpdate && !editableDestroy) return null

    const popUpKey = `Update interest group ${interestGroupName}`

    return (
        <SettingsHeaderItemPopUp scale={40} popUpKey={popUpKey}>
            {
                editableUpdate && (
                    <>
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
                    </>
                )
            }
            {
                editableDestroy && (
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
                )
            }
        </SettingsHeaderItemPopUp>
    )
}
