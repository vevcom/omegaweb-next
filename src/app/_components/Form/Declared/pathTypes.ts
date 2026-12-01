/**
 * The names of a schema's input: each key, and through a list of objects the names of its rows
 * after the list's own, with no index, as `variants.quotas.places`. A field inside a row is given
 * its row's index by the list around it.
 */
export type PathsOf<Input> = {
    [Key in keyof Input & string]: Key
        | ([RowOf<Input[Key]>] extends [never] ? never : `${Key}.${PathsOf<RowOf<Input[Key]>>}`)
}[keyof Input & string]

/** What the schema takes at a name. */
export type ValueAt<Input, Path extends string> = Path extends `${infer Key}.${infer Rest}`
    ? Key extends keyof Input ? ValueAt<RowOf<Input[Key]>, Rest> : never
    : Path extends keyof Input ? Input[Path] : never

/** The names whose value is a list of objects, which a list is given. */
export type ListPathsOf<Input> = {
    [Path in PathsOf<Input>]: [RowOf<ValueAt<Input, Path>>] extends [never] ? never : Path
}[PathsOf<Input>]

/** A row of a list of objects, and nothing for any other value. */
export type RowOf<Value> = NonNullable<Value> extends readonly (infer Row)[]
    ? Row extends Date | File ? never : Row extends object ? Row : never
    : never
