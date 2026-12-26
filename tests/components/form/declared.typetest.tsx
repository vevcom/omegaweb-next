import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { z } from 'zod'

// The declared form. Checked by `npx tsc --noEmit` and never run, so jest does not match its name.
// The `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const allowedByData = Require.custom<{ allowed: boolean }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteContract = defineSubContract('declaredTestNote', {
    update: { params: z.object({ noteId: z.number() }), data: z.object({ text: z.string() }) },
    destroy: { params: z.object({ noteId: z.number() }) },
})
const noteOperations = {
    update: defineSubOperation(noteContract.update, { read: false, operation: ({ data }) => data.text }),
    destroy: defineSubOperation(noteContract.destroy, { read: true, operation: () => undefined }),
}

const contract = defineContract('declaredTest', {
    create: {
        data: z.object({ name: z.string(), count: z.number().nullable(), rows: z.array(z.object({ title: z.string() })) }),
        authorizer: Require.nothing(),
    },
    rename: { params: z.object({ id: z.number() }), data: z.object({ name: z.string() }), authorizer: allowedByData },
    group: {
        data: z.discriminatedUnion('type', [
            z.object({ type: z.literal('SUB_GROUP'), name: z.string() }),
            z.object({ type: z.literal('COMMITTEE'), name: z.string(), committeeId: z.number().nullable() }),
        ]),
        authorizer: Require.nothing(),
    },
    place: {
        data: z.object({ location: z.string().optional() }),
        authorizer: Require.nothing(),
    },
    publishPlace: {
        authorizer: Require.nothing(),
        softCheck: defineSoftCheck<{ location?: string }>({ location: true }, () => undefined),
    },
    notes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: allowedByData, destroy: Require.nothing() },
    }),
    otherNotes: noteContract.implement({
        implementationParams: z.object({ otherId: z.string() }),
        authorizers: { update: Require.nothing(), destroy: Require.nothing() },
    }),
})
const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, {
        read: false,
        operation: ({ data }) => ({ id: data.name.length }),
    })),
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        authorizerData: () => ({ allowed: true }),
        operation: ({ data }) => data.name,
    })),
    group: makeAction(defineOperation(contract.group, { read: false, operation: ({ data }) => data.name })),
    place: makeAction(defineOperation(contract.place, { read: false, operation: () => undefined })),
    notes: {
        update: makeAction(noteOperations.update.implement(contract.notes.update, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
        destroy: makeAction(noteOperations.destroy.implement(contract.notes.destroy, { ownershipCheck: () => true })),
    },
    otherNotes: {
        update: makeAction(noteOperations.update.implement(contract.otherNotes.update, { ownershipCheck: () => true })),
        destroy: makeAction(noteOperations.destroy.implement(contract.otherNotes.destroy, { ownershipCheck: () => true })),
    },
})
const clientCapabilities = ClientCapabilities.from(capabilities)

// A plain form: every member reaches the body and nothing else, and its own values are `props`.

type CreateProps = { committees: { id: number, name: string }[] | null }
const createConfig = { capability: capabilities.create }
type CreateBody = Submitter.BodyOf<typeof createConfig, CreateProps>
declare const otherMembers: Submitter.BodyOf<{ capability: typeof capabilities.rename }>['members']

export const CreateSubmitter = Submitter.fromCapability(createConfig, members => (props: CreateProps) => <>
    <members.Field kind="string" name="name" label="Navn" />
    {/* @ts-expect-error -- a name the schema lacks */}
    <members.Field kind="string" name="nope" label="Navn" />
    <Rows members={members} props={props} />
    <members.Result>{result => result?.id}</members.Result>
    <members.Step afterSave={(result, values) => `${result.id}${values.name}`} />
</>)

function Rows({ members: { Field, List, Show, Values }, props: { committees } }: CreateBody) {
    return <>
        <List name="rows" newRow={{ title: '' }} addText="Legg til">
            <Field kind="string" name="rows.title" label="Tittel" />
        </List>
        <Show field="name" is="x">{committees?.length}</Show>
        <Values of={['count']}>{([count]) => count}</Values>
        {/* @ts-expect-error -- a helper's field is held to the form's schema too */}
        <Field kind="number" name="name" label="Navn" />
    </>
}

const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

// @ts-expect-error -- a field exists only inside its form's body
export const outside = <CreateSubmitter.Field kind="string" name="name" label="Navn" />

const renameBound = Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })
const renameAuthorizerBound = Submitter.bind(RenameSubmitter, { authorizerData: { allowed: true } })

export const plain = <>
    <Form.Form submitter={CreateSubmitter} props={{ committees: null }} defaultValues={{ name: 'a' }} saveBar />
    <Form.Allowed submitter={CreateSubmitter}>knapp</Form.Allowed>
    {/* @ts-expect-error -- the form's own values are required when it takes them */}
    <Form.Form submitter={CreateSubmitter} />
    {/* @ts-expect-error -- and held to their type */}
    <Form.Form submitter={CreateSubmitter} props={{ committees: 3 }} />
    {/* @ts-expect-error -- the body is declared with the form, so a mounted one takes no children */}
    <Form.Form submitter={CreateSubmitter} props={{ committees: null }}>barn</Form.Form>
    <Form.Form submitter={renameBound} editMode="overlay" fallback="nei" />
    <Form.Editable submitter={renameAuthorizerBound} overlay>knapp</Form.Editable>
    {/* @ts-expect-error -- a form with no values of its own takes no props */}
    <Form.Form submitter={renameBound} props={{}} />
    {/* @ts-expect-error -- the authorizer's data is still to bind when only the params are */}
    <Form.Form submitter={Submitter.bind(RenameSubmitter, { params: { id: 1 } })} />
    {/* @ts-expect-error -- edit mode is on or "overlay", not a word of its own */}
    <Form.Form submitter={renameBound} editMode="inline" />
    {/* @ts-expect-error -- a gate decides only the authorizer, so it takes no params */}
    <Form.Editable submitter={renameAuthorizerBound} params={{ id: 1 }}>knapp</Form.Editable>
    {/* @ts-expect-error -- and Allowed has no edit mode */}
    <Form.Allowed submitter={renameAuthorizerBound} overlay>knapp</Form.Allowed>
    {/* @ts-expect-error -- several gates are at least one */}
    <Form.Allowed anyOf={[]}>knapp</Form.Allowed>
    {/* @ts-expect-error -- another form's members are not this helper's */}
    <Rows members={otherMembers} props={{ committees: null }} />
</>

export const refusedPlainBindings = [
    Submitter.bind(RenameSubmitter, {
        params: { id: 1 },
        // @ts-expect-error -- a capability with no implementation params is bound none
        implementationParams: {},
    }),
]

// What else the config takes, as `Submitter.fromCapability` takes it.

const CommitteeSubmitter = Submitter.fromCapability(
    { capability: capabilities.group, member: { type: 'COMMITTEE' } },
    ({ Field }) => <>
        <Field kind="number" name="committeeId" label="Komité" />
        <Field kind="string" name="name" label="Navn" />
    </>,
)
export const SubGroupSubmitter = Submitter.fromCapability(
    { capability: capabilities.group, member: { type: 'SUB_GROUP' } },
    ({ Field }) => <>
        {/* @ts-expect-error -- a key of another member than the form's */}
        <Field kind="number" name="committeeId" label="Komité" />
    </>,
)
// @ts-expect-error -- a member of a schema that is no union
export const NoUnionSubmitter = Submitter.fromCapability({ capability: capabilities.create, member: { type: 'COMMITTEE' } })
// @ts-expect-error -- a value of the discriminator that names no member
export const NoMemberSubmitter = Submitter.fromCapability({ capability: capabilities.group, member: { type: 'BAND' } })

export const PlaceSubmitter = Submitter.fromCapability({
    capability: capabilities.place,
    softCheck: capabilities.publishPlace,
})
export const UncheckedSubmitter = Submitter.fromCapability({
    capability: capabilities.place,
    // @ts-expect-error -- the soft check of a capability that has none
    softCheck: capabilities.rename,
})

const NavigatingSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    navigateOnSuccess: (_saved, under: string, result) => appHref(`${under}/${result.id}`),
})
const FixedTargetSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    navigateOnSuccess: (_saved, _navigateWith, result) => appHref(`/a/${result.id}`),
})
const addressUnder = (under: string) => appHref(`${under}/a`)
// Without a type for `navigateWith` a declaration takes none, and is called with undefined.
export const UntypedPassedOnSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
    // @ts-expect-error -- a navigateWith of no type is handed to what takes a string
    navigateOnSuccess: (_saved, under) => addressUnder(under),
})
export const UntypedOfSubServiceSubmitter = Submitter.fromContract({
    entry: noteContract.update,
    // @ts-expect-error -- the same in the form of a sub-service
    navigateOnSuccess: (_saved, under) => addressUnder(under),
})

export const configured = <>
    <Form.Form submitter={CommitteeSubmitter} defaultValues={{ committeeId: 3 }} />
    <Form.Form submitter={NavigatingSubmitter} navigateWith="/a" />
    {/* @ts-expect-error -- what navigateOnSuccess is given is required */}
    <Form.Form submitter={NavigatingSubmitter} />
    <Form.Form submitter={FixedTargetSubmitter} />
    {/* @ts-expect-error -- a declaration that takes no navigateWith is given none */}
    <Form.Form submitter={FixedTargetSubmitter} navigateWith="/a" />
</>

// A sub-service: its form is implemented with an owner's bound capability where it is mounted, and is given its params
// bound and its own values at the tag.

type NoteProps = { heading: string }
const noteConfig = { entry: noteContract.update }
type NoteBody = Submitter.BodyOf<typeof noteConfig, NoteProps>

const UpdateNoteSubmitter = Submitter.fromContract(noteConfig, members => (props: NoteProps) => (
    <NoteText members={members} props={props} />
))
const DestroyNoteSubmitter = Submitter.fromContract({ entry: noteContract.destroy })

function NoteText({ members: { Field }, props: { heading } }: NoteBody) {
    return <>
        <Field kind="string" name="text" label={heading} />
        {/* @ts-expect-error -- a helper of a sub-service's form is held to its entry's schema */}
        <Field kind="string" name="nope" label={heading} />
    </>
}

/** A server component, which steps down to the part its child asks for and reads nothing of the object. */
function Notes({ noteId, owned }: { noteId: number, owned: ClientCapabilities.Of<typeof noteContract> }) {
    const update = Submitter.setCapability(UpdateNoteSubmitter, ClientCapabilities.under(owned, 'update'))
    const destroy = Submitter.setCapability(DestroyNoteSubmitter, ClientCapabilities.under(owned, 'destroy'))
    return <>
        <NoteEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'update')} />
        <Form.Form submitter={Submitter.bind(destroy, { params: { noteId } })} />
        <Form.Allowed anyOf={[update, destroy]}>knapp</Form.Allowed>
        {/* @ts-expect-error -- a group of capabilities is not mounted, only a form */}
        <Form.Form submitter={owned} />
        {/* @ts-expect-error -- nor gated */}
        <Form.Allowed submitter={owned}>knapp</Form.Allowed>
        {/* @ts-expect-error -- nor one of several gates */}
        <Form.Allowed anyOf={[owned]}>knapp</Form.Allowed>
    </>
}

/** The client component that mounts the form, which takes values of its own. */
function NoteEditor({ noteId, capability }: {
    noteId: number,
    capability: ClientCapabilities.Of<typeof noteContract.update>,
}) {
    const submitter = Submitter.setCapability(UpdateNoteSubmitter, capability)
    const bound = Submitter.bind(submitter, { params: { noteId } })
    const own = { heading: 'Tekst' }
    // @ts-expect-error -- the implementation params the owner bound are not bound again
    void Submitter.bind(submitter, { params: { noteId }, implementationParams: { ownerId: 1 } })
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={bound} props={own} defaultValues={{ text: 'Hei' }} />
        {/* @ts-expect-error -- the form's own values are given at the tag, and required there */}
        <Form.Form submitter={bound} />
        {/* @ts-expect-error -- held to the form's schema */}
        <Form.Form submitter={bound} props={own} defaultValues={{ text: 3 }} />
    </Form.Editable>
}

export const bound = <>
    <Notes noteId={1} owned={ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        implementationParams: { ownerId: 1 },
        authorizerData: { update: { allowed: true } },
    })} />
    {/* Neither of the other owner's authorizers needs data. */}
    <Notes
        noteId={1}
        owned={ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'otherNotes'), {
            implementationParams: { otherId: 'a' },
        })}
    />
    <Notes
        noteId={1}
        // @ts-expect-error -- an owner's capabilities that lack an entry the component calls
        owned={ClientCapabilities.bind(ClientCapabilities.from({ destroy: capabilities.notes.destroy }), {
            implementationParams: { ownerId: 1 },
        })}
    />
</>

export const refusedOwnerBindings = [
    // @ts-expect-error -- the implementation params may not be left undefined
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'otherNotes'), { implementationParams: undefined }),
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- the authorizer's data is held to that authorizer
        authorizerData: { update: { allowed: 'yes' } },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- authorizer data grouped otherwise than the capabilities are
        authorizerData: { notes: { update: { allowed: true } } },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'otherNotes'), {
        implementationParams: { otherId: 'a' },
        // @ts-expect-error -- the data of authorizers that need none
        authorizerData: { update: { allowed: true } },
    }),
    ClientCapabilities.bind(ClientCapabilities.from({ mine: capabilities.notes, theirs: capabilities.otherNotes }), {
        // @ts-expect-error -- an owner's implementation params for a group whose other owner takes others
        implementationParams: { otherId: 'a' },
    }),
]

// One value of implementation params is bound for all, so two implementations that take the same are bound together.
export const boundTogether = ClientCapabilities.bind(
    ClientCapabilities.from({ one: capabilities.notes, two: capabilities.notes }),
    {
        implementationParams: { ownerId: 1 },
        authorizerData: { one: { update: { allowed: true } }, two: { update: { allowed: true } } },
    },
)

// A body that is a function takes the form's own values.

// @ts-expect-error -- a function of no values, which no mount could give
export const HookedSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => () => (
    <Field kind="string" name="name" label="Navn" />
))
// @ts-expect-error -- the same of a sub-service's form
export const HookedContractSubmitter = Submitter.fromContract({ entry: noteContract.update }, ({ Field }) => () => (
    <Field kind="string" name="text" label="Tekst" />
))
