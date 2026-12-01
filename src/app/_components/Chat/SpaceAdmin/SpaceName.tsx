'use client'
import { SpaceNameField, SpaceNameSubSubmitter } from './SpaceSubSubmitters'

/** The form that renames a space, placed inside the submitter of an owner that offers it. */
export default function SpaceName({ space }: { space: { id: number, name: string } }) {
    return <SpaceNameSubSubmitter
        params={{ spaceId: space.id }}
        defaultValues={{ name: space.name }}
        title="Navn"
        submitText="Lagre"
        refreshOnSuccess
    >
        <SpaceNameField kind="string" name="name" label="Navn" />
    </SpaceNameSubSubmitter>
}
