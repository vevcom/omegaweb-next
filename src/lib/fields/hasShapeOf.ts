import { z } from 'zod'

const shapeIssues = new Set<z.ZodIssueCode>([
    z.ZodIssueCode.invalid_type,
    z.ZodIssueCode.invalid_literal,
    z.ZodIssueCode.invalid_union,
    z.ZodIssueCode.invalid_union_discriminator,
    z.ZodIssueCode.invalid_enum_value,
    z.ZodIssueCode.invalid_intersection_types,
])

/**
 * Whether a value has the type a schema takes, whether or not it passes the schema's rules, such as
 * a variant whose name is emptied while it is edited. A type that only a refine checks, such as
 * `z.instanceof`, is taken for a rule, so this is for schemas of plain values.
 */
export function hasShapeOf<Schema extends z.ZodTypeAny>(schema: Schema, value: unknown): value is z.input<Schema> {
    const parsed = schema.safeParse(value)
    return parsed.success || parsed.error.issues.every(issue => !shapeIssues.has(issue.code))
}
