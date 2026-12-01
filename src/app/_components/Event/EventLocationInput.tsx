'use client'

import Button from '@/components/UI/Button'
import EventLocationMap from '@/components/Event/EventLocationMap'
import TextInput from '@/components/UI/TextInput'
import NumberInput from '@/components/UI/NumberInput'
import Dropdown from '@/components/UI/Dropdown'
import { readLocationMap } from '@/lib/maps/locationMap'
import { useState } from 'react'
import type { LocationMap, locationMapSchema } from '@/lib/maps/locationMap'
import type { z } from 'zod'

/** What the input gives as the map: its schema checks it, so coordinates not typed yet are given as no number. */
export type LocationMapInput = z.input<typeof locationMapSchema> | null

type PropTypes = {
    name: string,
    defaultValue?: unknown,
    onChange: (locationMap: LocationMapInput) => void,
}

/** The map of an event's place, chosen from MazeMap or by coordinates, with a preview. It starts from `defaultValue`. */
export default function EventLocationInput({ name, defaultValue, onChange }: PropTypes) {
    const initialLocation = readLocationMap(defaultValue)
    const initial = {
        provider: initialLocation?.provider ?? 'NONE',
        mazeMapUrl: initialLocation?.provider === 'MAZEMAP' ? initialLocation.url : '',
        latitude: initialLocation?.provider === 'OPENSTREETMAP' ? String(initialLocation.latitude) : '',
        longitude: initialLocation?.provider === 'OPENSTREETMAP' ? String(initialLocation.longitude) : '',
    }
    const [preview, setPreview] = useState<LocationMap | null>(initialLocation)
    const [provider, setProvider] = useState(initial.provider)
    const [mazeMapUrl, setMazeMapUrl] = useState(initial.mazeMapUrl)
    const [latitude, setLatitude] = useState(initial.latitude)
    const [longitude, setLongitude] = useState(initial.longitude)
    const draft = { provider, mazeMapUrl, latitude, longitude }
    const change = (changes: Partial<typeof draft>) => onChange(locationMapOf({ ...draft, ...changes }))

    const validLocation = readLocationMap(locationMapOf(draft))

    return <fieldset
        className="
            min-w-0 m-0 p-0 border-none flex flex-col gap-4
            [&>button]:self-start
        "
    >
        <Dropdown
            name={`${name}Provider`}
            label="Karttype"
            value={provider}
            onChange={value => {
                setProvider(value)
                setPreview(null)
                change({ provider: value })
            }}
            options={[
                { value: 'NONE', label: 'Uten kart' },
                { value: 'MAZEMAP', label: 'MazeMap' },
                { value: 'OPENSTREETMAP', label: 'OpenStreetMap' },
            ]}
        />
        {provider === 'MAZEMAP' && <>
            <p>Velg et sted i MazeMap og lim inn den fulle lenken fra delingsmenyen.</p>
            <TextInput
                name={`${name}Url`}
                label="MazeMap-lenke"
                aria-label="MazeMap-lenke"
                required
                value={mazeMapUrl}
                onChange={event => {
                    setMazeMapUrl(event.target.value)
                    change({ mazeMapUrl: event.target.value })
                }}
            />
        </>}
        {provider === 'OPENSTREETMAP' && <>
            <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">
                Finn koordinater i Google Maps
            </a>
            <div className="
                grid grid-cols-2 gap-4
                max-mobile:grid-cols-1
            ">
                <NumberInput
                    name={`${name}Latitude`}
                    label="Breddegrad"
                    aria-label="Breddegrad"
                    min={-85}
                    max={85}
                    step="any"
                    required
                    value={latitude}
                    onChange={event => {
                        setLatitude(event.target.value)
                        change({ latitude: event.target.value })
                    }}
                />
                <NumberInput
                    name={`${name}Longitude`}
                    label="Lengdegrad"
                    aria-label="Lengdegrad"
                    min={-180}
                    max={180}
                    step="any"
                    required
                    value={longitude}
                    onChange={event => {
                        setLongitude(event.target.value)
                        change({ longitude: event.target.value })
                    }}
                />
            </div>
        </>}
        {provider !== 'NONE' && <Button
            type="button"
            color="neutral"
            disabled={!validLocation}
            onClick={() => setPreview(validLocation)}
        >
            Forhåndsvis kart
        </Button>}
        <EventLocationMap locationMap={preview} height="250px" />
    </fieldset>
}

function locationMapOf({ provider, mazeMapUrl, latitude, longitude }: {
    provider: string,
    mazeMapUrl: string,
    latitude: string,
    longitude: string,
}): LocationMapInput {
    if (provider === 'MAZEMAP') return { provider, url: mazeMapUrl }
    if (provider !== 'OPENSTREETMAP') return null
    return { provider, latitude: coordinateOf(latitude), longitude: coordinateOf(longitude) }
}

// A coordinate not typed is no number, which the schema refuses.
function coordinateOf(typed: string) {
    return typed.trim() ? Number(typed) : NaN
}
