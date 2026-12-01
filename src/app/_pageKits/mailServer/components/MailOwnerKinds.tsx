'use client'
import { newMailOwners } from './mailOwnersVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import type { VisibilityRequirement } from '@/services/visibility/types'

const NO_OWNERS: VisibilityRequirement[] = []

/** The kinds of a form creating an alias or a mailing list: every kind, and the owners it starts with. */
export const mailOwnerKinds = {
    ...Form.kinds,
    owners: Form.defineKind<{ writes: VisibilityRequirement[], props: Record<never, never> }>(
        NO_OWNERS,
        ({ field }) => <newMailOwners.Field
            requirements={hasShapeOf(visibilityRequirementsSchema, field.value) ? field.value : NO_OWNERS}
            onChange={field.set}
        />,
        { uncontrolled: true },
    ),
}
