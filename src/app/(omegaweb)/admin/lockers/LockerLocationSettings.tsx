import {
    DestroyLockerLocationAllowed,
    DestroyLockerLocationSubmitter,
    UpdateLockerLocationAllowed,
    UpdateLockerLocationField,
    UpdateLockerLocationSubmitter,
} from './lockerLocationSubmitters'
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
 * Whoever may delete a location may rename it, so the update's rule gates the pop-up.
 */
export default function LockerLocationSettings({ location }: PropTypes) {
    const popUpKey = `locker_location_${location.id}`
    const name = `${location.building} ${location.floor}. etasje`

    return (
        <UpdateLockerLocationAllowed>
            <SettingsHeaderItemPopUp popUpKey={popUpKey}>
                <div className="flex flex-col gap-4 min-w-[min(360px,80vw)]">
                    <UpdateLockerLocationSubmitter
                        params={{ id: location.id }}
                        defaultValues={{ building: location.building, floor: location.floor }}
                        title={`Endre ${name}`}
                        submitText="Lagre"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                    >
                        <UpdateLockerLocationField kind="string" name="building" label="Bygning" />
                        <UpdateLockerLocationField kind="number" name="floor" label="Etasje" />
                    </UpdateLockerLocationSubmitter>
                    <DestroyLockerLocationAllowed>
                        {location._count.lockers > 0 ? (
                            <p className="max-w-[360px] text-base-content/80">
                                Lokasjonen har {location._count.lockers} skap, og kan ikke slettes før de er slettet.
                            </p>
                        ) : (
                            <DestroyLockerLocationSubmitter
                                params={{ id: location.id }}
                                submitText="Slett lokasjonen"
                                submitColor="error"
                                refreshOnSuccess
                                closePopUpOnSuccess={popUpKey}
                                confirmation={{
                                    confirm: true,
                                    text: `Er du sikker på at du vil slette ${name}?`,
                                }}
                            />
                        )}
                    </DestroyLockerLocationAllowed>
                </div>
            </SettingsHeaderItemPopUp>
        </UpdateLockerLocationAllowed>
    )
}
