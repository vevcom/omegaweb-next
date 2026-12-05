import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { z } from 'zod'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'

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
    update: defineSubOperation(noteContract.update, { operation: ({ data }) => data.text }),
    destroy: defineSubOperation(noteContract.destroy, { operation: () => undefined }),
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
    create: makeAction(defineOperation(contract.create, { operation: ({ data }) => ({ id: data.name.length }) })),
    rename: makeAction(defineOperation(contract.rename, {
        authorizerData: () => ({ allowed: true }),
        operation: ({ data }) => data.name,
    })),
    group: makeAction(defineOperation(contract.group, { operation: ({ data }) => data.name })),
    place: makeAction(defineOperation(contract.place, { operation: () => undefined })),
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

// A plain form: every member reaches the body and nothing else, and its own values are `props`.

type CreateProps = { committees: { id: number, name: string }[] | null }
const createConfig = { capability: capabilities.create }
type CreateBody = Form.BodyOf<typeof createConfig, CreateProps>
declare const otherMembers: Form.BodyOf<{ capability: typeof capabilities.rename }>['members']

export const CreateSubmitter = Form.Submitter(createConfig, members => (props: CreateProps) => <>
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

const RenameSubmitter = Form.Submitter({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))

// @ts-expect-error -- a field exists only inside its form's body
export const outside = <CreateSubmitter.Field kind="string" name="name" label="Navn" />

export const plain = <>
    <Form.Form submitter={CreateSubmitter} props={{ committees: null }} defaultValues={{ name: 'a' }} saveBar />
    <Form.Allowed submitter={CreateSubmitter}>knapp</Form.Allowed>
    {/* @ts-expect-error -- the form's own values are required when it takes them */}
    <Form.Form submitter={CreateSubmitter} />
    {/* @ts-expect-error -- and held to their type */}
    <Form.Form submitter={CreateSubmitter} props={{ committees: 3 }} />
    {/* @ts-expect-error -- the body is declared with the form, so a mounted one takes no children */}
    <Form.Form submitter={CreateSubmitter} props={{ committees: null }}>barn</Form.Form>
    <Form.Form
        submitter={RenameSubmitter}
        params={{ id: 1 }}
        authorizerData={{ allowed: true }}
        editMode="overlay"
        fallback="nei"
    />
    <Form.Editable submitter={RenameSubmitter} authorizerData={{ allowed: true }} overlay>knapp</Form.Editable>
    {/* @ts-expect-error -- a form with no values of its own takes no props */}
    <Form.Form submitter={RenameSubmitter} params={{ id: 1 }} authorizerData={{ allowed: true }} props={{}} />
    {/* @ts-expect-error -- the rule's data is required of a submitter with nothing bound */}
    <Form.Form submitter={RenameSubmitter} params={{ id: 1 }} />
    {/* @ts-expect-error -- and so are its params */}
    <Form.Form submitter={RenameSubmitter} authorizerData={{ allowed: true }} />
    {/* @ts-expect-error -- and the rule's data of its gate */}
    <Form.Allowed submitter={RenameSubmitter}>knapp</Form.Allowed>
    {/* @ts-expect-error -- edit mode is on or "overlay", not a word of its own */}
    <Form.Form submitter={RenameSubmitter} params={{ id: 1 }} authorizerData={{ allowed: true }} editMode="inline" />
    {/* @ts-expect-error -- a gate decides only the rule, so it takes no params */}
    <Form.Editable submitter={RenameSubmitter} authorizerData={{ allowed: true }} params={{ id: 1 }}>knapp</Form.Editable>
    {/* @ts-expect-error -- and Allowed has no edit mode */}
    <Form.Allowed submitter={RenameSubmitter} authorizerData={{ allowed: true }} overlay>knapp</Form.Allowed>
    {/* @ts-expect-error -- a capability with no implementation params takes none */}
    <Form.Form submitter={RenameSubmitter} params={{ id: 1 }} authorizerData={{ allowed: true }} implementationParams={{}} />
    {/* @ts-expect-error -- another form's members are not this helper's */}
    <Rows members={otherMembers} props={{ committees: null }} />
</>

// What else the config takes, as `Form.Submitter` takes it.

const CommitteeSubmitter = Form.Submitter(
    { capability: capabilities.group, member: { type: 'COMMITTEE' } },
    ({ Field }) => <>
        <Field kind="number" name="committeeId" label="Komité" />
        <Field kind="string" name="name" label="Navn" />
    </>,
)
export const SubGroupSubmitter = Form.Submitter(
    { capability: capabilities.group, member: { type: 'SUB_GROUP' } },
    ({ Field }) => <>
        {/* @ts-expect-error -- a key of another member than the form's */}
        <Field kind="number" name="committeeId" label="Komité" />
    </>,
)
// @ts-expect-error -- a member of a schema that is no union
export const NoUnionSubmitter = Form.Submitter({ capability: capabilities.create, member: { type: 'COMMITTEE' } })
// @ts-expect-error -- a value of the discriminator that names no member
export const NoMemberSubmitter = Form.Submitter({ capability: capabilities.group, member: { type: 'BAND' } })

export const PlaceSubmitter = Form.Submitter({ capability: capabilities.place, softCheck: capabilities.publishPlace })
// @ts-expect-error -- the soft check of a capability that has none
export const UncheckedSubmitter = Form.Submitter({ capability: capabilities.place, softCheck: capabilities.rename })

const NavigatingSubmitter = Form.Submitter({
    capability: capabilities.create,
    navigateOnSuccess: (_saved, under: string, result) => appHref(`${under}/${result.id}`),
})

export const configured = <>
    <Form.Form submitter={CommitteeSubmitter} defaultValues={{ committeeId: 3 }} />
    <Form.Form submitter={NavigatingSubmitter} navigateWith="/a" />
    {/* @ts-expect-error -- what navigateOnSuccess is given is required */}
    <Form.Form submitter={NavigatingSubmitter} />
</>

// A sub-service: its submitters are implemented at once, bound in an object with the owner's values, and mounted
// by `Form.Form` where a component steps down to them.

type NoteProps = { heading: string }
const noteConfig = { subContract: noteContract.update }
type NoteBody = Form.BodyOf<typeof noteConfig, NoteProps>

const UpdateNoteSubSubmitter = Form.SubSubmitter(noteConfig, members => (props: NoteProps) => (
    <NoteText members={members} props={props} />
))
const DestroyNoteSubSubmitter = Form.SubSubmitter({ subContract: noteContract.destroy })

function NoteText({ members: { Field }, props: { heading } }: NoteBody) {
    return <>
        <Field kind="string" name="text" label={heading} />
        {/* @ts-expect-error -- a helper of a sub-service's form is held to its entry's schema */}
        <Field kind="string" name="nope" label={heading} />
    </>
}

type NoteSubmitters<UpdateRule extends Rule, DestroyRule extends Rule, ImplementationParams> = {
    update: Form.ImplementedSubmitter<typeof noteContract.update, UpdateRule, ImplementationParams, never, NoteProps>,
    destroy: Form.ImplementedSubmitter<typeof noteContract.destroy, DestroyRule, ImplementationParams>,
}

export function implementNoteSubmitters<UpdateRule extends Rule, DestroyRule extends Rule, ImplementationParams>(
    implemented: {
        update: ImplementedCapability<typeof noteContract.update, UpdateRule, ImplementationParams>,
        destroy: ImplementedCapability<typeof noteContract.destroy, DestroyRule, ImplementationParams>,
    },
): NoteSubmitters<UpdateRule, DestroyRule, ImplementationParams> {
    const update = UpdateNoteSubSubmitter.implement(implemented.update)
    const destroy = DestroyNoteSubSubmitter.implement(implemented.destroy)
    return { update, destroy }
}

const ownerNoteSubmitters = implementNoteSubmitters(capabilities.notes)
const otherNoteSubmitters = implementNoteSubmitters(capabilities.otherNotes)

/** A server component, which steps down to the part its child asks for and reads nothing of the object. */
function Notes<UpdateRule extends Rule, DestroyRule extends Rule, ImplementationParams>({ noteId, submitters }: {
    noteId: number,
    submitters: Form.BoundSubmitters<{ notes: NoteSubmitters<UpdateRule, DestroyRule, ImplementationParams> }>,
}) {
    return <>
        <Note noteId={noteId} submitters={Form.under(submitters, 'notes')} />
        {/* @ts-expect-error -- a key the part does not have */}
        <Note noteId={noteId} submitters={Form.under(submitters, 'nope')} />
        {/* @ts-expect-error -- the whole where a part of it is asked for */}
        <Note noteId={noteId} submitters={submitters} />
    </>
}

function Note<UpdateRule extends Rule, DestroyRule extends Rule, ImplementationParams>({ noteId, submitters }: {
    noteId: number,
    submitters: Form.BoundSubmitters<NoteSubmitters<UpdateRule, DestroyRule, ImplementationParams>>,
}) {
    return <>
        <NoteEditor noteId={noteId} submitter={Form.under(submitters, 'update')} />
        <NoteRemover noteId={noteId} submitter={Form.under(submitters, 'destroy')} />
        {/* @ts-expect-error -- the destroy's submitter where the update's is asked for */}
        <NoteEditor noteId={noteId} submitter={Form.under(submitters, 'destroy')} />
        {/* @ts-expect-error -- a group of submitters is not mounted, only one */}
        <Form.Form submitter={submitters} params={{ noteId }} />
        {/* @ts-expect-error -- nor gated */}
        <Form.Allowed submitter={submitters}>knapp</Form.Allowed>
        <Form.Allowed anyOf={[Form.under(submitters, 'update'), Form.under(submitters, 'destroy')]}>knapp</Form.Allowed>
        {/* @ts-expect-error -- nor one of several gates */}
        <Form.Allowed anyOf={[submitters]}>knapp</Form.Allowed>
        {/* @ts-expect-error -- which are bound: a submitter with nothing bound has its values given at its own gate */}
        <Form.Allowed anyOf={[RenameSubmitter]}>knapp</Form.Allowed>
        {/* @ts-expect-error -- and at least one */}
        <Form.Allowed anyOf={[]}>knapp</Form.Allowed>
    </>
}

/** The client component that mounts the form. */
function NoteEditor<UpdateRule extends Rule, ImplementationParams>({ noteId, submitter }: {
    noteId: number,
    submitter: Form.BoundSubmitters<NoteSubmitters<UpdateRule, Rule, ImplementationParams>['update']>,
}) {
    const own = { heading: 'Tekst' }
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={submitter} params={{ noteId }} props={{ heading: 'Tekst' }} defaultValues={{ text: 'Hei' }} />
        {/* @ts-expect-error -- params stay open at the tag, and are required there */}
        <Form.Form submitter={submitter} props={{ heading: 'Tekst' }} />
        {/* @ts-expect-error -- the form's own values too */}
        <Form.Form submitter={submitter} params={{ noteId }} />
        {/* @ts-expect-error -- held to the form's schema */}
        <Form.Form submitter={submitter} params={{ noteId }} props={{ heading: 'Tekst' }} defaultValues={{ text: 3 }} />
        {/* @ts-expect-error -- the rule's data the owner bound is not given again */}
        <Form.Form submitter={submitter} params={{ noteId }} props={own} authorizerData={{ allowed: true }} />
        {/* @ts-expect-error -- nor the implementation params */}
        <Form.Form submitter={submitter} params={{ noteId }} props={own} implementationParams={{ ownerId: 1 }} />
        {/* @ts-expect-error -- nor at a gate */}
        <Form.Allowed submitter={submitter} authorizerData={{ allowed: true }}>knapp</Form.Allowed>
    </Form.Editable>
}

function NoteRemover<DestroyRule extends Rule, ImplementationParams>({ noteId, submitter }: {
    noteId: number,
    submitter: Form.BoundSubmitters<NoteSubmitters<Rule, DestroyRule, ImplementationParams>['destroy']>,
}) {
    return <Form.Form submitter={submitter} params={{ noteId }} />
}

const ownerSubmitters = { notes: ownerNoteSubmitters }

export const bound = <>
    <Notes noteId={1} submitters={Form.boundSubmitters(ownerSubmitters, {
        implementationParams: { ownerId: 1 },
        authorizerData: { notes: { update: { allowed: true } } },
    })} />
    <Note noteId={1} submitters={Form.boundSubmitters(ownerNoteSubmitters, {
        implementationParams: { ownerId: 1 },
        authorizerData: { update: { allowed: true } },
    })} />
    {/* Neither of the other owner's rules needs data. */}
    <Note noteId={1} submitters={Form.boundSubmitters(otherNoteSubmitters, { implementationParams: { otherId: 'a' } })} />
    {/* @ts-expect-error -- the implementation params are required */}
    <Note noteId={1} submitters={Form.boundSubmitters(otherNoteSubmitters, {})} />
    {/* @ts-expect-error -- and may not be left undefined */}
    <Note noteId={1} submitters={Form.boundSubmitters(otherNoteSubmitters, { implementationParams: undefined })} />
    {/* @ts-expect-error -- the data of a rule that needs data is required */}
    <Note noteId={1} submitters={Form.boundSubmitters(ownerNoteSubmitters, { implementationParams: { ownerId: 1 } })} />
    <Note noteId={1} submitters={Form.boundSubmitters(ownerNoteSubmitters, {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- and held to that rule
        authorizerData: { update: { allowed: 'yes' } },
    })} />
    <Note noteId={1} submitters={Form.boundSubmitters(ownerNoteSubmitters, {
        // @ts-expect-error -- another owner's implementation params
        implementationParams: { otherId: 'a' },
        authorizerData: { update: { allowed: true } },
    })} />
    <Note noteId={1} submitters={Form.boundSubmitters(ownerNoteSubmitters, {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- rule data grouped otherwise than the submitters are
        authorizerData: { notes: { update: { allowed: true } } },
    })} />
    <Note noteId={1} submitters={Form.boundSubmitters(otherNoteSubmitters, {
        implementationParams: { otherId: 'a' },
        // @ts-expect-error -- the data of a rule that needs none
        authorizerData: { update: { allowed: true } },
    })} />
    {/* @ts-expect-error -- an owner's object that lacks a submitter the component mounts */}
    <Note noteId={1} submitters={Form.boundSubmitters({ destroy: ownerNoteSubmitters.destroy }, {
        implementationParams: { ownerId: 1 },
    })} />
    {/* A plain form's submitters are bound the same way, with no implementation params. */}
    <Form.Allowed anyOf={[Form.under(Form.boundSubmitters({ rename: RenameSubmitter, create: CreateSubmitter }, {
        authorizerData: { rename: { allowed: true } },
    }), 'rename')]}>knapp</Form.Allowed>
</>

// Two implementations with implementation params of their own are bound apart, since one value is bound for all.

const bothOwnersSubmitters = { mine: ownerNoteSubmitters, theirs: otherNoteSubmitters }

export const boundApart = [
    Form.boundSubmitters(bothOwnersSubmitters, {
        // @ts-expect-error -- one owner's implementation params for both
        implementationParams: { ownerId: 1 },
        authorizerData: { mine: { update: { allowed: true } } },
    }),
    Form.boundSubmitters(bothOwnersSubmitters, {
        // @ts-expect-error -- nor the other's
        implementationParams: { otherId: 'a' },
        authorizerData: { mine: { update: { allowed: true } } },
    }),
    Form.boundSubmitters({ one: ownerNoteSubmitters, two: ownerNoteSubmitters }, {
        implementationParams: { ownerId: 1 },
        authorizerData: { one: { update: { allowed: true } }, two: { update: { allowed: true } } },
    }),
]

// A body that is a function takes the form's own values.

// @ts-expect-error -- a function of no values, which no mount could give
export const HookedSubmitter = Form.Submitter({ capability: capabilities.rename }, ({ Field }) => () => (
    <Field kind="string" name="name" label="Navn" />
))
// @ts-expect-error -- the same of a sub-service's form
export const HookedSubSubmitter = Form.SubSubmitter({ subContract: noteContract.update }, ({ Field }) => () => (
    <Field kind="string" name="text" label="Tekst" />
))
