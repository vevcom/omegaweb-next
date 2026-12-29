import { texts } from './texts'
import type { LockerLocationBody } from './LockerSubmitters'

/** The building and floor of a locker: the floors offered are those of the building chosen. */
export default function LockerLocationFields({ members: { Field, Show }, props: { locations } }: LockerLocationBody) {
    const buildings = Array.from(new Set(locations.map(location => location.building)))

    return <>
        <Field
            kind="select"
            name="building"
            label={texts.building}
            options={buildings.map(building => ({ value: building, label: building }))}
        />
        {buildings.map(building => (
            <Show key={building} field="building" is={building}>
                <Field
                    kind="select"
                    name="floor"
                    label={texts.floor}
                    options={floorsOf(locations, building).map(floor => ({ value: floor, label: texts.floorNumber(floor) }))}
                />
            </Show>
        ))}
    </>
}

function floorsOf(locations: LockerLocationBody['props']['locations'], building: string) {
    return locations
        .filter(location => location.building === building)
        .map(location => location.floor)
        .sort((one, two) => one - two)
}
