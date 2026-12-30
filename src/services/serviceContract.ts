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
 * params schema, its data schema, its authorizer and, where it has one, its soft check, which a form
 * runs as it is filled in (see `defineSoftCheck`). A key may also hold a group of entries, such as
 * the one an owner gets from implementing a sub-contract, and a group may hold groups, to any depth.
 * This file imports nothing of the server, so a contract can be imported by the browser too. The
 * name is the service's, a literal unique among the contracts, which tells two contracts of the
 * very same entries apart.
 */
export function defineContract<
    Name extends string,
    Entries extends EntriesConfig & KnownKeysOnly<Entries>,
>(name: string extends Name ? never : Name, entries: Entries): Contract<Name, Entries>
// The signature above gives the types, which a copy made with Object.fromEntries cannot, and the marks no value holds.
export function defineContract(name: string, entries: object): object {
    return namedEntries(name, entries)
}

/**
 * What each sub-operation of a sub-service takes: an entry per sub-operation, with its params
 * schema and its data schema and no authorizer. An owner implements an entry in its own contract, with
 * its authorizer and the implementation params only the owner knows, or implements it whole, with an
 * authorizer for each entry. A key may also hold an entry of another sub-contract, such as the cms image
 * an article holds as its cover, or another sub-contract whole, such as the sections an article
 * holds, each of whose entries keeps its own sub-contract's mark, so what an owner implements there
 * is taken where that sub-contract's entry is. The name tells two sub-contracts of the very same entries
 * apart, so it is a literal, unique among them and the contracts.
 */
export function defineSubContract<
    Name extends string,
    Entries extends SubEntriesConfig & KnownSubKeysOnly<Entries> & { implement?: never },
>(name: string extends Name ? never : Name, entries: Entries): SubContract<Name, Entries>
// The signature above gives the types, which a copy made with Object.fromEntries cannot, and the marks no value holds.
export function defineSubContract(name: string, entries: SubEntriesConfig): object {
    const subEntries = Object.fromEntries(Object.entries(entries).map(([key, config]) => [
        key,
        isSubEntry(config) || isSubContract(config) ? config : ownSubEntry(`${name}.${key}`, config),
    ]))
    const implement = ({ implementationParams, authorizers }: {
        implementationParams?: z.ZodTypeAny,
        authorizers: AnyEntryAuthorizers,
    }) => namedEntries(name, implementedEntries(subEntries, authorizers, implementationParams))
    return { ...subEntries, implement }
}

/**
 * Joins a contract with the actions of its operations, by key, through its groups. The result has
 * every key of the contract, with no action where none was given.
 */
export function defineCapabilities<
    Entries extends ContractGroup,
    Actions extends ActionsOf<Entries, Actions>,
>(contract: Entries, actions: Actions): DeclaredCapabilities<Entries, Actions>
// The signature above gives the types, which a copy made with Object.fromEntries cannot.
export function defineCapabilities(contract: object, actions: object): object {
    return capabilitiesOf(contract, actions)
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

/**
 * The entry of a sub-contract that an owner's entry, or the capability made from it, implements, read from the mark it
 * carries, for what that entry takes and gives where only the owner's capability is at hand. Never for one that
 * implements nothing.
 */
export type ImplementedSubEntryOf<Implementation> =
    Implementation extends Implementing<SubMarkOf<infer Name extends string, infer Entries, infer Key>>
        ? Key extends keyof Entries
            ? SubContractEntry<
                SubMarkOf<Name, Entries, Key>,
                SchemaOf<Entries[Key], 'params'>,
                SchemaOf<Entries[Key], 'data'>,
                Entries[Key] extends { returns: Returns<infer Result> } ? Result : unknown
            >
            : never
        : never

/** An owner's entry that implements this entry of a sub-contract, as a factory of the sub-service takes it. */
export type ImplementedEntry<
    SubEntry extends AnySubContractEntry,
    Mark,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends Schema,
> =
    & ContractEntry<Mark, SubEntry['params'], SubEntry['data'], EntryAuthorizer, ImplementationParamsSchema>
    & ImplementationOf<SubEntry>

/** An authorizer as an entry holds it: a `Require` chain, with or without the data it still needs. */
export type AnyEntryAuthorizer = RequireBuilder<
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The data is contravariant, so any alone takes it.
    any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The filter is the authorizer's, so any stands for it.
    any,
    UserGuaranteeOption,
    UserGuaranteeOption
>

/** The data an authorizer still needs before it can be run. */
export type EntryAuthorizerData<EntryAuthorizer extends AnyEntryAuthorizer> =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Only the data is read, and any matches the rest.
    EntryAuthorizer extends RequireBuilder<infer RequiredData, any, any, any> ? RequiredData : never

export type ContractEntry<
    Mark,
    ParamsSchema extends Schema,
    DataSchema extends Schema,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends Schema = undefined,
> = {
    /** The contract's name and the entry's key, through the key of the group it stands in, which a message names it by. */
    readonly name: string,
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    readonly implementationParams: ImplementationParamsSchema,
    readonly authorizer: EntryAuthorizer,
} & Marked<Mark>

export type SubContractEntry<SubMark, ParamsSchema extends Schema, DataSchema extends Schema, Result = unknown> = {
    /** The sub-contract's name and the entry's key, which a message names it by. */
    readonly name: string,
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    /**
     * The owner's entry for this sub-operation: the sub-entry's schemas with the owner's authorizer and implementation
     * params, and the retry guard when the owner asks for it.
     */
    readonly implement: <
        EntryAuthorizer extends AnyEntryAuthorizer,
        ImplementationParamsSchema extends Schema = undefined,
        ResultSchema extends GuardedResultSchema | undefined = undefined,
    >(owner: {
        implementationParams?: ImplementationParamsSchema,
        authorizer: EntryAuthorizer,
        result?: ResultSchema,
    } & GuardAsked<ResultSchema>) =>
        & ImplementedEntryConfig<SubMark, ParamsSchema, DataSchema, EntryAuthorizer, ImplementationParamsSchema>
        & GuardedEntry<ResultSchema>,
} & SubMarked<SubMark> & Returns<Result>

type AnyContractEntry = ContractEntry<unknown, Schema, Schema, AnyEntryAuthorizer, Schema>

export type AnySubContractEntry =
    & { readonly name: string, readonly params: Schema, readonly data: Schema }
    & SubMarked<unknown>

/**
 * A contract, or a group of its entries on a key of another, such as the one an owner gets from
 * implementing a whole sub-contract, holding entries and groups to any depth.
 */
type ContractGroup = { readonly [key: string]: AnyContractEntry | ContractGroup }

/** What `defineContract` takes: an entry or a group on each key, and in each group the same. */
type EntriesConfig = { readonly [key: string]: EntryConfig | EntriesConfig }

/** What `defineSubContract` takes on a key: an entry, an entry of another sub-contract, or another sub-contract whole. */
type SubEntriesConfig = Readonly<Record<string, SubEntryConfig | AnySubContractEntry | AnySubContract>>

/** A sub-contract, which alone has an `implement` and no mark of its own. */
type AnySubContract = { readonly implement: (owner: never) => unknown }

type Schema = z.ZodTypeAny | undefined

type PlainEntryConfig = {
    params?: z.ZodTypeAny,
    data?: z.ZodTypeAny,
    authorizer: AnyEntryAuthorizer,
    softCheck?: AnySoftCheck,
    retryGuard?: true,
    result?: GuardedResultSchema,
}

/**
 * What the operation of an entry guarded against retries gives: an object of plain data, which JSON keeps as it is
 * given. The schema says it, since what is kept is read back with it.
 */
export type GuardedResultSchema = z.ZodType<PlainResult, z.ZodTypeDef, PlainResult>

type PlainResult = Readonly<Record<string, PlainValue>>

type PlainValue = string | number | boolean | null | readonly PlainValue[] | { readonly [key: string]: PlainValue }

/**
 * What the data of a guarded entry may hold: plain data, which the key is held to as it is given, and files, of which it is
 * held to the name, the size and the type.
 */
export type Fingerprintable =
    | string | number | boolean | null | undefined | Date | File
    | readonly Fingerprintable[]
    | { readonly [key: string]: Fingerprintable }

/** Carried by an entry whose operation runs an act once for each key it is sent with, and by its capability. */
export type RetryGuarded = { readonly retryGuard: true }

type GuardAsked<ResultSchema extends GuardedResultSchema | undefined> =
    [ResultSchema] extends [undefined] ? { retryGuard?: undefined } : { retryGuard: true } & KeptWhole<ResultSchema>

/**
 * Refuses a result schema that lets a key be left out anywhere, which an index signature lets through: a key given as
 * undefined is not kept by JSON, so it cannot be read back as it was given.
 */
type KeptWhole<ResultSchema> = ResultSchema extends z.ZodTypeAny
    ? [HoldsUndefined<z.infer<ResultSchema>>] extends [false] ? unknown : { readonly resultMayLeaveOutAKey: never }
    : unknown

/** Whether a value may hold undefined anywhere. Plain data as a whole holds none, which ends the walk through it. */
type HoldsUndefined<Value> =
    undefined extends Value ? true
        : PlainValue extends Value ? false
            : Value extends readonly (infer Item)[] ? HoldsUndefined<Item>
                : Value extends object
                    ? true extends { [Key in keyof Value]-?: HoldsUndefined<Value[Key]> }[keyof Value] ? true : false
                    : false

type GuardedEntry<ResultSchema extends GuardedResultSchema | undefined> =
    [ResultSchema] extends [GuardedResultSchema] ? RetryGuarded & { readonly result: ResultSchema } : unknown

type GuardedEntryOf<Config> =
    Config extends { retryGuard: true, result: infer ResultSchema extends GuardedResultSchema }
        ? GuardedEntry<ResultSchema>
        : unknown

/** What a capability carries of the guard: that its entry asks for one, which a form reads to send a key. */
type GuardOfCapability<Entry> = Entry extends RetryGuarded ? RetryGuarded : unknown

/** What `implement` of a sub-contract's entry gives, and nothing else can, since nothing else gives the mark. */
type ImplementedEntryConfig<
    SubMark,
    ParamsSchema extends Schema,
    DataSchema extends Schema,
    EntryAuthorizer extends AnyEntryAuthorizer,
    ImplementationParamsSchema extends Schema,
> = {
    readonly params: ParamsSchema,
    readonly data: DataSchema,
    readonly implementationParams: ImplementationParamsSchema,
    readonly authorizer: EntryAuthorizer,
} & Implementing<SubMark>

type AnyImplementedEntryConfig = ImplementedEntryConfig<unknown, Schema, Schema, AnyEntryAuthorizer, Schema>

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
 * its owner gives the `ownershipCheck` to the sub-operation's `implement` and not to the entry. It is a
 * mapped type and not a conditional one, since a conditional type at its top loses the data type
 * of an authorizer written in the entry with a check of its own, such as `Require.filter(...)`. A group
 * is checked the same way, to any depth, and an entry already made, such as one of the group an
 * implemented sub-contract gives, is taken as it is.
 */
type KnownKeysOnly<Entries> = {
    [Key in keyof Entries]: KnownPartsOnly<Entries[Key]>
}

/**
 * A group's entries are checked as the contract's are, and no branch gives one on as it is, since
 * an entry in a group would then lose the data type of its authorizer as above. Below the contract's top
 * a key named as a part of an entry or of a capability takes that part alone, never a group. At run
 * time `authorizer` is what marks an entry, an authorizer written in a group keyed as another part would
 * lose its data type, and the lint rule against reaching into a capability takes such a key for a part.
 */
type KnownPartsOnly<EntryOrGroup> = {
    [Part in keyof EntryOrGroup]: Part extends symbol
        ? EntryOrGroup[Part]
        : Part extends 'retryGuard'
            ? EntryOrGroup extends { result: GuardedResultSchema } ? true : { readonly retryGuardNeedsResult: never }
        : Part extends 'result'
            ? EntryOrGroup extends { retryGuard: true }
                ? KnownPart<EntryOrGroup[Part], GuardedResultSchema> & KeptWhole<EntryOrGroup[Part]>
                : { readonly resultIsSaidOnlyWithRetryGuard: never }
        : Part extends keyof PlainEntryConfig
            ? KnownPart<EntryOrGroup[Part], PlainEntryConfig[Part]>
            : Part extends 'implementationParams'
                ? KnownPart<EntryOrGroup[Part], Schema> & KnownPartOfEntry<EntryOrGroup, Part>
                : Part extends 'name'
                    ? KnownPart<EntryOrGroup[Part], string> & KnownPartOfEntry<EntryOrGroup, Part>
                    : Part extends 'action' ? never
                        : EntryOrGroup extends EntryConfig ? never : KnownPartsOnly<EntryOrGroup[Part]>
}

type KnownPart<PartOrGroup, PartType> = PartOrGroup extends PartType ? PartOrGroup : PartType

/** Nothing for a part of a group or of an entry already made, and never for a part an entry to be made does not take. */
type KnownPartOfEntry<EntryOrGroup, Part> = EntryOrGroup extends Marked<unknown>
    ? unknown
    : EntryOrGroup extends Implementing<unknown>
        ? Part extends keyof AnyImplementedEntryConfig ? unknown : never
        : EntryOrGroup extends EntryConfig ? never : unknown

type KnownSubKeysOnly<Entries> = {
    [Key in keyof Entries]: Entries[Key] extends AnySubContractEntry | AnySubContract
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
 * apart when their schemas and authorizer are the same, and the contract's name tells two contracts of
 * the very same entries apart. Both are invariant in the mark, since an action that takes less than
 * the entry would otherwise pass as one of it, and a contract named by a union or a pattern would
 * take the actions of every contract its name covers. The entries of a group are marked with the
 * path of keys to them and this contract, since every owner's group of one sub-contract may
 * otherwise have the same type.
 */
type Contract<Name extends string, Entries> = GroupOfContract<Name, Entries, Entries, []>

type GroupOfContract<Name extends string, Entries, Group, Path extends string[]> = {
    readonly [Key in keyof Group & string]: Group[Key] extends EntryConfig
        ? ContractEntry<
            { key: PathTo<Path, Key>, name: Invariant<Name>, contract: Invariant<Entries> },
            SchemaOf<Group[Key], 'params'>,
            SchemaOf<Group[Key], 'data'>,
            Group[Key]['authorizer'],
            SchemaOf<Group[Key], 'implementationParams'>
        > & ImplementingOf<Group[Key]> & SoftCheckOf<Group[Key]> & GuardedEntryOf<Group[Key]>
        : GroupOfContract<Name, Entries, Group[Key], [...Path, Key]>
}

/** The key of an entry on the contract itself, and the path of keys to one in a group. */
type PathTo<Path extends string[], Key extends string> = Path extends [] ? Key : [...Path, Key]

/**
 * Each entry is marked with its key and its sub-contract, as the entries of a contract are, and with
 * its name, except an entry of another sub-contract, which keeps its own mark, and another
 * sub-contract held whole, which is as it is. `implement` gives the owner's contract for the whole
 * sub-contract, with the sub-contracts it holds as groups, which does not compile until
 * `authorizers` names every entry, in groups as the sub-contract is.
 */
type SubContract<Name extends string, Entries> = {
    readonly [Key in keyof Entries & string as HeldSubContract<Entries[Key], never, Key>]:
        Entries[Key] extends AnySubContractEntry ? Entries[Key] : SubContractEntry<
            SubMarkOf<Name, Entries, Key>,
            SchemaOf<Entries[Key], 'params'>,
            SchemaOf<Entries[Key], 'data'>,
            Entries[Key] extends { returns: Returns<infer Result> } ? Result : unknown
        >
} & {
    readonly [Key in keyof Entries & string as HeldSubContract<Entries[Key], Key, never>]: Entries[Key]
} & {
    readonly implement: <
        Authorizers extends AuthorizersOf<SubContract<Name, Entries>>,
        ImplementationParamsSchema extends Schema = undefined,
    >(owner: {
        implementationParams?: ImplementationParamsSchema,
        authorizers: Authorizers,
    }) => Contract<Name, ImplementedGroup<SubContract<Name, Entries>, Authorizers, ImplementationParamsSchema>>,
}

/** `Held` for another sub-contract held whole, and `Other` for an entry, whose own type has an `implement` too. */
type HeldSubContract<Value, Held, Other> =
    Value extends AnySubContractEntry ? Other : Value extends AnySubContract ? Held : Other

/** An authorizer for every entry of a sub-contract, and for a sub-contract it holds those of its entries the same way. */
type AuthorizersOf<SubContractType> = {
    readonly [Key in SubKeyOf<SubContractType>]: SubContractType[Key] extends AnySubContractEntry
        ? AnyEntryAuthorizer
        : AuthorizersOf<SubContractType[Key]>
}

/** The owner's entry for each entry of a sub-contract, with its authorizer, and a group for each sub-contract it holds. */
type ImplementedGroup<SubContractType, Authorizers, ImplementationParamsSchema extends Schema> = {
    [Key in SubKeyOf<SubContractType>]: SubContractType[Key] extends
        & SubMarked<infer SubMark>
        & { readonly params: infer ParamsSchema extends Schema, readonly data: infer DataSchema extends Schema }
        ? ImplementedEntryConfig<
            SubMark, ParamsSchema, DataSchema, AuthorizerAt<Authorizers, Key>, ImplementationParamsSchema
        >
        : ImplementedGroup<SubContractType[Key], AuthorizersAt<Authorizers, Key>, ImplementationParamsSchema>
}

/** The keys of a sub-contract's entries and of the sub-contracts it holds, and not its `implement`. */
type SubKeyOf<SubContractType> = Exclude<keyof SubContractType & string, 'implement'>

type AuthorizerAt<Authorizers, Key> =
    Key extends keyof Authorizers ? Authorizers[Key] extends AnyEntryAuthorizer ? Authorizers[Key] : never : never

type AuthorizersAt<Authorizers, Key> = Key extends keyof Authorizers ? Authorizers[Key] : never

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
} & Marked<Entry[typeof contractMark]>

/** The action of each entry, and for a group the actions of its entries the same way. */
type ActionsOf<Entries, Actions> = {
    [Key in keyof Actions]: Key extends keyof Entries
        ? Entries[Key] extends AnyContractEntry ? ActionOfEntry<Entries[Key]> : ActionsOf<Entries[Key], Actions[Key]>
        : never
}

type DeclaredCapabilities<Entries extends ContractGroup, Actions> = {
    readonly [Key in keyof Entries]: Entries[Key] extends AnyContractEntry
        ? DeclaredCapability<Entries[Key], ActionOfKey<Actions, Key, undefined>>
            & ImplementingOf<Entries[Key]>
            & SoftCheckOf<Entries[Key]>
            & GuardOfCapability<Entries[Key]>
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
        const { params, data, implementationParams, authorizer, softCheck, retryGuard } = part
        const guard = retryGuard === true ? { retryGuard } : {}
        return [key, { params, data, implementationParams, authorizer, softCheck, action, ...guard }]
    }))
}

/** Each entry with its name, the contract's and its key, and the entries of a group named through the keys to it. */
function namedEntries(name: string, entries: object): object {
    return Object.fromEntries(Object.entries(entries).map(([key, entryOrGroup]: [string, unknown]) => {
        const part = objectOrEmpty(entryOrGroup)
        if (!('authorizer' in part)) return [key, namedEntries(`${name}.${key}`, part)]
        return [key, { ...part, name: `${name}.${key}` }]
    }))
}

/** An entry of the sub-contract itself, whose `implement` gives the owner's entry with the owner's authorizer. */
function ownSubEntry(name: string, { params, data }: SubEntryConfig) {
    return {
        name,
        params,
        data,
        implement: ({ implementationParams, authorizer, retryGuard, result }: {
            implementationParams?: z.ZodTypeAny,
            authorizer: AnyEntryAuthorizer,
            retryGuard?: true,
            result?: GuardedResultSchema,
        }) => ({
            params,
            data,
            implementationParams,
            authorizer,
            ...(retryGuard ? { retryGuard, result } : {}),
        }),
    }
}

/** Each entry of a sub-contract implemented with its authorizer, and a sub-contract it holds with those given for it. */
function implementedEntries(
    subEntries: object,
    authorizers: AnyEntryAuthorizers,
    implementationParams?: z.ZodTypeAny,
): object {
    return Object.fromEntries(Object.entries(subEntries).flatMap(([key, subEntryOrHeld]: [string, unknown]) => {
        const part = objectOrEmpty(subEntryOrHeld)
        if (!isSubEntry(part) && !isSubContract(part)) return []
        const authorizer = authorizers[key]
        if (authorizer && isSubEntry(part) && isAuthorizer(authorizer)) {
            return [[key, part.implement({ implementationParams, authorizer })]]
        }
        if (authorizer && isSubContract(part) && !isAuthorizer(authorizer)) {
            return [[key, implementedEntries(part, authorizer, implementationParams)]]
        }
        throw new Error(`The implementation of a sub-contract gives no authorizer for ${key}.`)
    }))
}

type AnyEntryAuthorizers = { readonly [key: string]: AnyEntryAuthorizer | AnyEntryAuthorizers | undefined }

function isAuthorizer(value: AnyEntryAuthorizer | AnyEntryAuthorizers): value is AnyEntryAuthorizer {
    return 'auth' in value && typeof value.auth === 'function'
}

/** An entry of a sub-contract, its own or one it holds, which alone has `implement` beside a name. */
function isSubEntry(value: object): value is AnySubContractEntry & Pick<AnySubEntry, 'implement'> {
    return 'implement' in value && typeof value.implement === 'function'
        && 'name' in value && typeof value.name === 'string'
}

type AnySubEntry = SubContractEntry<unknown, Schema, Schema>

/** A sub-contract held whole, whose `implement` stands beside its entries. */
function isSubContract(value: object): value is AnySubContract {
    return 'implement' in value && typeof value.implement === 'function' && !isSubEntry(value)
}

function objectOrEmpty(value: unknown): object {
    return typeof value === 'object' && value !== null ? value : {}
}
