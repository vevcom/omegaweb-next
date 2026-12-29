'use client'
import VisibilityMatrixEditor from './VisibilityMatrixEditor/VisibilityMatrixEditor'
import { Form } from '@/components/Form/Form'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import type { DefaultMembershipRequirements } from './pickedGroups'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { LanguageText } from '@/lib/languages'

const NO_REQUIREMENTS: VisibilityRequirement[] = []

/** The kinds of a form of a visibility: every kind, and the editor of the requirements with its wording. */
export const visibilityKinds = {
    ...Form.kinds,
    visibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: VisibilityWording }>(
        NO_REQUIREMENTS,
        ({ field, verb, everyone, defaultMembershipRequirements }) => editorOf(
            field,
            { verb, everyone, defaultMembershipRequirements },
        ),
    ),
}

/** The editor of the requirements as a kind of another form, its wording bound and its heading carried as its label. */
export function visibilityKind({ heading, ...wording }: VisibilityWording & { heading: LanguageText }) {
    return Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_REQUIREMENTS,
        ({ field }) => editorOf(field, wording),
        { label: heading },
    )
}

export type VisibilityWording = {
    verb: LanguageText,
    everyone?: LanguageText,
    defaultMembershipRequirements: DefaultMembershipRequirements,
}

function editorOf(
    field: { initialValue: unknown, set: (requirements: VisibilityRequirement[]) => void },
    { verb, everyone, defaultMembershipRequirements }: VisibilityWording,
) {
    return <VisibilityMatrixEditor
        defaultValue={hasShapeOf(visibilityRequirementsSchema, field.initialValue) ? field.initialValue : NO_REQUIREMENTS}
        onChange={field.set}
        verb={verb}
        everyone={everyone}
        defaultMembershipRequirements={defaultMembershipRequirements}
    />
}
