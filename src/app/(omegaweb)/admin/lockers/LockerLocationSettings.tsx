import { DestroyLockerLocationSubmitter, UpdateLockerLocationSubmitter } from './LockerLocationSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'

type PropTypes = {
    location: {
        id: number,
        building: string,
        floor: number,
        _count: { lockers: number },
    },
}

/**
 * The settings pop-up of one locker location: renaming it, and deleting it once it holds no lockers.
 * Whoever may delete a location may rename it, so the update's authorizer gates the pop-up.
 */
export default function LockerLocationSettings({ location }: PropTypes) {
    const pickText = usePickText()
    const popUpKey = `locker_location_${location.id}`
    const name = `${location.building} ${location.floor}. etasje`

    return (
        <Form.Allowed submitter={UpdateLockerLocationSubmitter}>
            <SettingsHeaderItemPopUp popUpKey={popUpKey}>
                <div className="flex flex-col gap-4 min-w-[min(360px,80vw)]">
                    <Form.Form
                        submitter={Submitter.bind(UpdateLockerLocationSubmitter, { params: { id: location.id } })}
                        defaultValues={{ building: location.building, floor: location.floor }}
                        title={texts.changeLocation(location)}
                        submitText={texts.save}
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                    />
                    <Form.Allowed submitter={DestroyLockerLocationSubmitter}>
                        {location._count.lockers > 0 ? (
                            <p className="max-w-[360px] text-base-content/80">
                                {pickText(texts.hasLockers(location._count.lockers))}
                            </p>
                        ) : (
                            <Form.Form
                                submitter={Submitter.bind(DestroyLockerLocationSubmitter, { params: { id: location.id } })}
                                submitText={texts.deleteLocation}
                                submitColor="error"
                                refreshOnSuccess
                                closePopUpOnSuccess={popUpKey}
                                confirmation={{
                                    confirm: true,
                                    text: `Er du sikker på at du vil slette ${name}?`,
                                }}
                            />
                        )}
                    </Form.Allowed>
                </div>
            </SettingsHeaderItemPopUp>
        </Form.Allowed>
    )
}
