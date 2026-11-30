import type { RequireBuilder } from '@/auth/authorizer/Require'
import type { UserGuaranteeOption } from '@/auth/session/Session'
import type { Action } from '@/services/actionTypes'
import type { AnySoftCheck } from '@/services/softCheck'
import type { z } from 'zod'

// Declared and never defined, so the marks are in the types alone and no value holds them.
declare const contractMark: unique symbol
declare const subContractMark: unique symbol
declare const implementsMark: unique symbol
declare const returnsMark: unique symbol

/**
 * What each operation of a service takes and who may run it: an entry per operation, with its
 * params schema, its data schema, its rule and, where it has one, its soft check, which a form
 * runs as it is filled in (see `defineSoftCheck`). A key may also hold a whole contract, such as
 * the one an owner gets from implementing a sub-contract. This file imports nothing of the server,
 * so a contract can be imported by the browser too. The name is the service's, a literal unique
 * among the contracts, which tells two contracts of the very same entries apart.
 */
export function defineContract<
    Name extends string,
    Entries extends Record<string, EntryConfig | ContractGroup> & KnownKeysOnly<Entries>,
>(name: string extends Name ? never : Name, entries: Entries): Contract<Name, Entries> {
    // namedEntries copies the entries as an object, and the marks are properties no value holds.
    return namedEntries(name, entries) as Contract<Name, Entries>
}

/**
 * What each sub-operation of a sub-service takes: an entry per sub-operation, with its params
 * schema and its data schema and no rule. An owner implements an entry in its own contract, with
 * its rule and the implementation params only the owner knows, or implements it whole, with a
 * rule for each entry. A key may also hold an entry of another sub-contract, such as the cms image
 * an article holds as its cover, which keeps that sub-contract's mark, so what an owner implements
 * there is taken where that sub-contract's entry is. The name is in the types alone, and tells two
 * sub-contracts of the very same entries apart, so it is a literal, unique among them.
 */
export function defineSubContract<
    Name extends string,
    Entries extends Record<string, SubEntryConfig | AnySubContractEntry> & KnownSubKeysOnly<Entries> & { implement?: never },
>(name: string extends Name ? never : Name, entries: Entries): SubContract<Name, Entries> {
    const subEntries = Object.entries(entries).map(([key, config]) => [key, isHeldSubEntry(config) ? config : {
        name: `${name}.${key}`,
        params: config.params,
        data: config.data,
        implement: ({ implementationParams, authorizer }: { implementationParams?: z.ZodTypeAny, authorizer: Rule }) => ({
            params: config.params,
            data: config.data,
            implementationParams,
            authorizer,
        }),
    }] as const)
    const implement = ({ implementationParams, authorizers }: {
        implementationParams?: z.ZodTypeAny,
        authorizers: Partial<Record<string, Rule>>,
    }) => namedEntries(name, Object.fromEntries(subEntries.map(([key, subEntry]) => {
        const authorizer = authorizers[key]
        if (!authorizer) throw new Error(`The implementation of a sub-contract gives no rule for ${key}.`)
        return [key, subEntry.implement({ implementationParams, authorizer })]
    })))
    // Object.fromEntries types every key as string, and the marks are properties no value holds.
    return { ...Object.fromEntries(subEntries), implement } as SubContract<Name, Entries>
}

/**
 * Joins a contract with the actions of its operations, by key. The result has every key of the
 * contract, with no action where none was given.
 */
export function defineCapabilities<
    Entries extends Record<string, AnyContractEntry | ContractGroup>,
    Actions extends ActionsOf<Entries, Actions>,
>(contract: Entries, actions: Actions): DeclaredCapabilities<Entries, Actions> {
    // Object.fromEntries types every key as string, so the contract's keys are asserted.
    return capabilitiesOf(contract, actions) as DeclaredCapabilities<Entries, Actions>
}

/**
 * What the operation of a sub-contract's entry returns, said in the types alone, for the UI of its sub-service to read:
 * `returns: returns<{ email: string }>()`. Every operation made from the entry is held to it.
 */
export function returns<Result>(): Returns<Result> {
    return {}
}

/** What a sub-contract's entry says its operation returns, unknown when it says nothing. */
export type ResultOf<SubEntry> = SubEntry extends Returns<infer Result> ? Result : unknown

/** Carried by an entry, by the operation made from it and by the action made from that. */
export type Marked<Mark> = { readonly [contractMark]: Mark }

/** The mark of a value, or nothing for a value that has none, such as an operation made without an entry. */
export type MarkOf<Value> = Value extends Marked<infer Mark> ? Marked<Mark> : unknown

/** Carried by an entry of a sub-contract, so the sub-operation made from it knows the entries that implement it. */
type SubMarked<SubMark> = { readonly [subContractMark]: SubMark }

/** Carried by an owner's entry that implements the entry of a sub-contract with this mark. */
export type Implementing<SubMark> = { readonly [implementsMark]: SubMark }

/** Carried by an entry that implements nothing, which is what a plain operation is made from. */
export type ImplementingNothing = { readonly [implementsMark]?: undefined }

/** Carried by an owner's entry that implements this entry of a sub-contract, and by the capability made from it. */
export type ImplementationOf<SubEntry extends SubMarked<unknown>> = Implementing<SubEntry[typeof subContractMark]>

/** An owner's entry that implements this entry of a sub-contract, as a factory of the sub-service takes it. */
export type ImplementedEntry<
    SubEntry extends AnySubContractEntry,
    Mark,
    EntryRule extends Rule,
    ImplementationParamsSchema extends Schema,
> =
    & ContractEntry<Mark, SubEntry['params'], SubEntry['data'], EntryRule, ImplementationParamsSchema>
    & ImplementationOf<SubEntry>

/** A rule as an entry holds it: a `Require` chain, with or without the data it still needs. */
export type Rule = RequireBuilder<
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The data is contravariant, so any alone takes it.
    any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The filter is each rule's own, so any stands for it.
    any,
    UserGuaranteeOption,
    UserGuaranteeOption
>

/** The data a rule still needs before it can be run. */
export type RuleData<EntryRule extends Rule> =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Only the data is read, and any matches the rest.
    EntryRule extends RequireBuilder<infer RequiredData, any, any, any> ? RequiredData : never

export type ContractEntry<
    Mark,
    ParamsSchema extends Schema,
    DataSchema extends Schema,
    EntryRule extends Rule,
    ImplementationParamsSchema extends Schema = undefined,
> = {
    /** The contract's name and the entry's key, through the key of the group it stands in, which a message names it by. */
    readonly name: string,
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    readonly implementationParams: ImplementationParamsSchema,
    readonly authorizer: EntryRule,
} & Marked<Mark>

export type SubContractEntry<SubMark, ParamsSchema extends Schema, DataSchema extends Schema, Result = unknown> = {
    /** The sub-contract's name and the entry's key, which a message names it by. */
    readonly name: string,
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    /** The owner's entry for this sub-operation: the sub-entry's schemas with the owner's rule and implementation params. */
    readonly implement: <EntryRule extends Rule, ImplementationParamsSchema extends Schema = undefined>(owner: {
        implementationParams?: ImplementationParamsSchema,
        authorizer: EntryRule,
    }) => ImplementedEntryConfig<SubMark, ParamsSchema, DataSchema, EntryRule, ImplementationParamsSchema>,
} & SubMarked<SubMark> & Returns<Result>

type AnyContractEntry = ContractEntry<unknown, Schema, Schema, Rule, Schema>

export type AnySubContractEntry =
    & { readonly name: string, readonly params: Schema, readonly data: Schema }
    & SubMarked<unknown>

/** A contract on a key of another, such as the one an owner gets from implementing a whole sub-contract. */
type ContractGroup = Readonly<Record<string, AnyContractEntry>>

type Schema = z.ZodTypeAny | undefined

type PlainEntryConfig = {
    params?: z.ZodTypeAny,
    data?: z.ZodTypeAny,
    authorizer: Rule,
    softCheck?: AnySoftCheck,
}

/** What `implement` of a sub-contract's entry gives, and nothing else can, since nothing else gives the mark. */
type ImplementedEntryConfig<
    SubMark,
    ParamsSchema extends Schema,
    DataSchema extends Schema,
    EntryRule extends Rule,
    ImplementationParamsSchema extends Schema,
> = {
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    readonly implementationParams: ImplementationParamsSchema,
    readonly authorizer: EntryRule,
} & Implementing<SubMark>

type AnyImplementedEntryConfig = ImplementedEntryConfig<unknown, Schema, Schema, Rule, Schema>

type EntryConfig = PlainEntryConfig | AnyImplementedEntryConfig

type SubEntryConfig = {
    params?: z.ZodTypeAny,
    data?: z.ZodTypeAny,
    returns?: Returns<unknown>,
}

/** A property no value holds, so what it says is in the types alone. */
type Returns<Result> = { readonly [returnsMark]?: Result }

/**
 * Refuses a key an entry does not have, such as a misspelt `parms`, which would otherwise be
 * dropped without a word. An implemented entry takes what `implement` gives it and no more, since
 * an `ownershipCheck` there would make the sub-operation's `implement` take today's form. It is a
 * mapped type and not a conditional one, since a conditional type at its top loses the data type
 * of a rule written in the entry with a check of its own, such as `Require.filter(...)`.
 */
type KnownKeysOnly<Entries> = {
    [Key in keyof Entries]: {
        [Part in keyof Entries[Key]]: Part extends keyof PlainEntryConfig
            ? Entries[Key][Part]
            : Entries[Key] extends Implementing<unknown>
                ? Part extends keyof AnyImplementedEntryConfig ? Entries[Key][Part] : never
                : Entries[Key] extends ContractGroup ? Entries[Key][Part] : never
    }
}

type KnownSubKeysOnly<Entries> = {
    [Key in keyof Entries]: Entries[Key] extends AnySubContractEntry
        ? Entries[Key]
        : { [Part in keyof Entries[Key]]: Part extends keyof SubEntryConfig ? Entries[Key][Part] : never }
}

type SchemaOf<Config, Part extends 'params' | 'data' | 'implementationParams'> =
    Config extends Record<Part, infer PartSchema extends z.ZodTypeAny> ? PartSchema : undefined

type ImplementingOf<Config> = Config extends Implementing<infer SubMark> ? Implementing<SubMark> : ImplementingNothing

/** The soft check of an entry that has one, and nothing of an entry that has none. */
type SoftCheckOf<Config> = Config extends { softCheck: infer SoftCheck extends AnySoftCheck }
    ? { readonly softCheck: SoftCheck }
    : unknown

/**
 * Each entry is marked with its key and its contract. The key tells two entries of one contract
 * apart when their schemas and rule are the same, and the contract's name tells two contracts of
 * the very same entries apart. Both are invariant in the mark, since an action that takes less than
 * the entry would otherwise pass as one of it, and a contract named by a union or a pattern would
 * take the actions of every contract its name covers. The entries of
 * a group on a key are marked again with the two keys and this contract, since every owner's group
 * of one sub-contract may otherwise have the same type.
 */
type Contract<Name extends string, Entries extends Record<string, EntryConfig | ContractGroup>> = {
    readonly [Key in keyof Entries & string]: Entries[Key] extends EntryConfig
        ? ContractEntry<
            { key: Key, name: Invariant<Name>, contract: Invariant<Entries> },
            SchemaOf<Entries[Key], 'params'>,
            SchemaOf<Entries[Key], 'data'>,
            Entries[Key]['authorizer'],
            SchemaOf<Entries[Key], 'implementationParams'>
        > & ImplementingOf<Entries[Key]> & SoftCheckOf<Entries[Key]>
        : Entries[Key] extends ContractGroup ? GroupOfContract<Name, Entries, Key, Entries[Key]> : never
}

type GroupOfContract<Name extends string, Entries, Key extends string, Group extends ContractGroup> = {
    readonly [InnerKey in keyof Group & string]: ContractEntry<
        { key: [Key, InnerKey], name: Invariant<Name>, contract: Invariant<Entries> },
        Group[InnerKey]['params'],
        Group[InnerKey]['data'],
        Group[InnerKey]['authorizer'],
        Group[InnerKey]['implementationParams']
    > & ImplementingOf<Group[InnerKey]>
}

/**
 * Each entry is marked with its key and its sub-contract, as the entries of a contract are, and with
 * its name, except an entry of another sub-contract, which keeps its own mark. `implement` gives the
 * owner's contract for the whole sub-contract, which does not compile until `authorizers` names
 * every entry.
 */
type SubContract<Name extends string, Entries extends Record<string, SubEntryConfig | AnySubContractEntry>> = {
    readonly [Key in keyof Entries & string]: Entries[Key] extends AnySubContractEntry ? Entries[Key] : SubContractEntry<
        SubMarkOf<Name, Entries, Key>,
        SchemaOf<Entries[Key], 'params'>,
        SchemaOf<Entries[Key], 'data'>,
        Entries[Key] extends { returns: Returns<infer Result> } ? Result : unknown
    >
} & {
    readonly implement: <
        Authorizers extends Readonly<Record<keyof Entries & string, Rule>>,
        ImplementationParamsSchema extends Schema = undefined,
    >(owner: {
        implementationParams?: ImplementationParamsSchema,
        authorizers: Authorizers,
    }) => Contract<Name, {
        [Key in keyof Entries & string]: ImplementedEntryConfig<
            Entries[Key] extends SubMarked<infer SubMark> ? SubMark : SubMarkOf<Name, Entries, Key>,
            SchemaOf<Entries[Key], 'params'>,
            SchemaOf<Entries[Key], 'data'>,
            Authorizers[Key],
            ImplementationParamsSchema
        >
    }>,
}

type SubMarkOf<Name extends string, Entries, Key> = { key: Key, name: Invariant<Name>, subContract: Invariant<Entries> }

/** A function type that takes and gives the type, so a mark holding it is neither wider nor narrower. */
type Invariant<Type> = (value: Type) => Type

/** What `makeAction` gives for the operation of an entry, whatever it returns. */
type ActionOfEntry<Entry extends AnyContractEntry> =
    Action<unknown, Entry['implementationParams'], Entry['params'], Entry['data']> & Marked<Entry[typeof contractMark]>

type DeclaredCapability<Entry extends AnyContractEntry, EntryAction> = {
    readonly params: Entry['params'],
    readonly data: Entry['data'],
    readonly implementationParams: Entry['implementationParams'],
    readonly authorizer: Entry['authorizer'],
    readonly action: EntryAction,
}

/** The action of each entry, and for a contract on a key the actions of its entries the same way. */
type ActionsOf<Entries, Actions> = {
    [Key in keyof Actions]: Key extends keyof Entries
        ? Entries[Key] extends AnyContractEntry ? ActionOfEntry<Entries[Key]> : ActionsOf<Entries[Key], Actions[Key]>
        : never
}

type DeclaredCapabilities<Entries extends Record<string, AnyContractEntry | ContractGroup>, Actions> = {
    readonly [Key in keyof Entries]: Entries[Key] extends AnyContractEntry
        ? DeclaredCapability<Entries[Key], ActionOfKey<Actions, Key, undefined>>
            & ImplementingOf<Entries[Key]>
            & SoftCheckOf<Entries[Key]>
        : Entries[Key] extends ContractGroup ? DeclaredCapabilities<Entries[Key], ActionOfKey<Actions, Key, object>>
        : never
}

type ActionOfKey<Actions, Key, None> = Key extends keyof Actions ? Actions[Key] : None

function capabilitiesOf(contract: object, actions: object): object {
    const actionOf: Partial<Record<string, unknown>> = actions
    return Object.fromEntries(Object.entries(contract).map(([key, entryOrGroup]: [string, unknown]) => {
        const action = actionOf[key]
        const part: Partial<Record<string, unknown>> = objectOrEmpty(entryOrGroup)
        if (!('authorizer' in part)) return [key, capabilitiesOf(part, objectOrEmpty(action))]
        const { params, data, implementationParams, authorizer, softCheck } = part
        return [key, { params, data, implementationParams, authorizer, softCheck, action }]
    }))
}

/** Each entry with its name, the contract's and its key, and the entries of a contract on a key named through that key. */
function namedEntries(name: string, entries: object): object {
    return Object.fromEntries(Object.entries(entries).map(([key, entryOrGroup]: [string, unknown]) => {
        const part = objectOrEmpty(entryOrGroup)
        if (!('authorizer' in part)) return [key, namedEntries(`${name}.${key}`, part)]
        return [key, { ...part, name: `${name}.${key}` }]
    }))
}

/** An entry of another sub-contract held on a key, which alone has `implement`. */
function isHeldSubEntry(
    config: SubEntryConfig | AnySubContractEntry,
): config is AnySubContractEntry & Pick<SubContractEntry<unknown, Schema, Schema>, 'implement'> {
    return 'implement' in config
}

function objectOrEmpty(value: unknown): object {
    return typeof value === 'object' && value !== null ? value : {}
}
