'use client'
import { UpdateOmbulNameSubmitter } from '@/app/(omegaweb)/ombul/OmbulSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { appHref } from '@/lib/sites/href'
import type { Ombul } from '@/prisma-generated-pn-types'

/**
 * The ombul's name, which in edit mode is edited in place and saved with its button or Enter. A saved name goes to
 * the page of the ombul by its new name.
 */
export default function ChangeName({ ombul }: { ombul: Pick<Ombul, 'id' | 'name'> }) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateOmbulNameSubmitter, { params: { id: ombul.id } })}
            editMode
            fallback={<h1>{ombul.name}</h1>}
            defaultValues={{ name: ombul.name }}
            navigateWith={appHref('/ombul')}
            submitButton={false}
        />
    )
}
