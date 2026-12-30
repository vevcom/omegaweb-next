import { segments } from './segments'
import type { AddressData, IsUnion, Segment, TextCount } from './segments'

/**
 * Says which fields of a model stand in an address: `by<Committee>().name('shortName')`. A kind with one field takes the
 * name of the model's, and one with several a map from its own: `by<Company>().nameAndId({ name: 'name', id: 'id' })`.
 * A link is given those fields and need hold no others.
 */
export function by<Model extends object>(): By<Model>
export function by(): object {
    return Object.fromEntries(Object.entries(segments).map(([kind, segment]) => [
        kind,
        (fields: string | Record<string, string>) => bound(segment, fields),
    ]))
}

type Segments = typeof segments
type By<Model extends object> = {
    readonly [Kind in keyof Segments]: Segments[Kind] extends Segment<infer Fields, infer Param, infer Texts>
        ? BindingOf<Model, Fields, Param, Texts>
        : never
}
type BindingOf<
    Model extends object, Fields extends object, Param, Texts extends TextCount,
> = IsUnion<keyof Fields> extends true
    ? <const Map extends { readonly [Field in keyof Fields]: FieldOfType<Model, Fields[Field]> }>(
        fields: Map,
    ) => AddressData<Pick<Model, Map[keyof Fields]>, Param, Texts>
    : <const Field extends FieldOfType<Model, Fields[keyof Fields]>>(
        field: Field,
    ) => AddressData<Pick<Model, Field>, Param, Texts>
type FieldOfType<Model, Type> = { [Field in keyof Model]-?: Model[Field] extends Type ? Field : never }[keyof Model]

/** The kind, given what it encodes from the fields of the model. */
function bound(
    segment: { fields: readonly string[], encode(of: object): string },
    modelFields: string | Record<string, string>,
) {
    return {
        ...segment,
        encode: (of: Record<string, unknown>) => segment.encode(Object.fromEntries(segment.fields.map(field => [
            field,
            of[typeof modelFields === 'string' ? modelFields : modelFields[field]],
        ]))),
    }
}
