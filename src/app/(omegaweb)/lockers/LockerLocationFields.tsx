import type { UpdateLockerField } from './lockerSubmitters'
import type { ReactNode } from 'react'

type PropTypes = {
    /**
     * The field of the submitter around these, typed as the update form's, which takes the building
     * and the floor alone. The create form's fits it, since it takes them alike.
     */
    Field: typeof UpdateLockerField,
    /** The part of the submitter around these shown by the building, which either form's is. */
    Show: (props: { field: 'building', is: string, children: ReactNode }) => ReactNode,
    locations: { building: string, floor: number }[],
}

/** The building and floor of a locker: the floors offered are those of the building chosen. */
export default function LockerLocationFields({ Field, Show, locations }: PropTypes) {
    const buildings = Array.from(new Set(locations.map(location => location.building)))

    return <>
        <Field
            kind="select"
            name="building"
            label="Bygning"
            options={buildings.map(building => ({ value: building, label: building }))}
        />
        {buildings.map(building => (
            <Show key={building} field="building" is={building}>
                <Field
                    kind="select"
                    name="floor"
                    label="Etasje"
                    options={floorsOf(locations, building).map(floor => ({ value: floor, label: `${floor}.` }))}
                />
            </Show>
        ))}
    </>
}

function floorsOf(locations: PropTypes['locations'], building: string) {
    return locations
        .filter(location => location.building === building)
        .map(location => location.floor)
        .sort((one, two) => one - two)
}
