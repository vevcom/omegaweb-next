'use client'
import { UpdateOmbulField, UpdateOmbulSubmitter, UpdateOmbulValues } from '@/app/(omegaweb)/ombul/ombulSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import useEditMode from '@/hooks/useEditMode'
import { appHref } from '@/lib/sites/href'
import type { Ombul } from '@/prisma-generated-pn-types'

/**
 * The ombul's name, which in edit mode is edited in place and saved with its button or Enter. A saved name goes to
 * the page of the ombul by its new name.
 */
export default function ChangeName({ ombul }: { ombul: Pick<Ombul, 'id' | 'name'> }) {
    const editable = useEditMode({ capability: ombulCapabilities.update })

    if (!editable) return <h1>{ombul.name}</h1>
    return (
        <UpdateOmbulSubmitter
            params={{ id: ombul.id }}
            defaultValues={{ name: ombul.name }}
            navigateWith={appHref('/ombul')}
            submitButton={false}
        >
            <UpdateOmbulField kind="inPlaceText" name="name" label="Navn" as="h1" />
            <UpdateOmbulValues of={['name']}>{([name]) => (
                <UpdateOmbulValues of={['name']} saved>{([saved]) => name !== saved && (
                    <Form.SubmitButton>Endre</Form.SubmitButton>
                )}</UpdateOmbulValues>
            )}</UpdateOmbulValues>
        </UpdateOmbulSubmitter>
    )
}
