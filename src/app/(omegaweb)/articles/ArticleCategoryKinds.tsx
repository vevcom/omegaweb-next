'use client'
import { articleCategoryVisibility } from './articleCategoryVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import type { VisibilityRequirement } from '@/services/visibility/types'

const NO_REQUIREMENTS: VisibilityRequirement[] = []

/** The kinds of the form creating a category: every kind, and the editor of each of its levels. */
export const articleCategoryKinds = {
    ...Form.kinds,
    adminVisibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_REQUIREMENTS,
        ({ field }) => <articleCategoryVisibility.admin.Field
            defaultValue={requirementsOf(field.initialValue)}
            onChange={field.set}
        />,
    ),
    regularVisibility: Form.defineKind.uncontrolled<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_REQUIREMENTS,
        ({ field }) => <articleCategoryVisibility.regular.Field
            defaultValue={requirementsOf(field.initialValue)}
            onChange={field.set}
        />,
    ),
}

function requirementsOf(value: unknown) {
    return hasShapeOf(visibilityRequirementsSchema, value) ? value : NO_REQUIREMENTS
}
