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
    visibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: VisibilityWording }>(
        NO_REQUIREMENTS,
        ({ field: { initialValue, set }, verb, everyone, defaultMembershipRequirements }) => <VisibilityMatrixEditor
            defaultValue={hasShapeOf(visibilityRequirementsSchema, initialValue) ? initialValue : NO_REQUIREMENTS}
            onChange={set}
            verb={verb}
            everyone={everyone}
            defaultMembershipRequirements={defaultMembershipRequirements}
        />,
    ),
}

export type VisibilityWording = {
    verb: string,
    everyone?: string,
    defaultMembershipRequirements: DefaultMembershipRequirements,
}
