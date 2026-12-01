'use client'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { Form } from '@/components/Form/Declared/Form'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import type { DefaultMembershipRequirements } from './pickedGroups'
import type { VisibilityRequirement } from '@/services/visibility/types'

const NO_REQUIREMENTS: VisibilityRequirement[] = []

/** The kinds of a form of a visibility: every kind, and the editor of the requirements with its wording. */
export const visibilityKinds = {
    ...Form.kinds,
    visibility: Form.defineKind<{ writes: VisibilityRequirement[], props: VisibilityWording }>(
        NO_REQUIREMENTS,
        ({ field, verb, everyone, defaultMembershipRequirements }) => <VisibilityMatrixEditor
            requirements={hasShapeOf(visibilityRequirementsSchema, field.value) ? field.value : NO_REQUIREMENTS}
            onChange={field.set}
            verb={verb}
            everyone={everyone}
            defaultMembershipRequirements={defaultMembershipRequirements}
        />,
        { uncontrolled: true },
    ),
}

export type VisibilityWording = {
    verb: string,
    everyone?: string,
    defaultMembershipRequirements: DefaultMembershipRequirements,
}
