import { Form } from '@/components/Form/Form'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { cabinArticleClientCapabilities } from '@/capabilities/cabin/article/clientCapabilities'
import { manualChatSpaceClientCapabilities } from '@/capabilities/manualChat/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { Require } from '@/auth/authorizer/Require'
import { cmsImageContract } from '@/services/cms/images/contract'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { z } from 'zod'
import type { articleContract } from '@/services/cms/articles/contract'
import type { articleSectionContract } from '@/services/cms/articleSections/contract'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'

// The submitter's binding. Checked by `npx tsc --noEmit` and never run, so jest does not match its name.
// The `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const allowedByData = Require.custom<{ allowed: boolean }>(
    ({ allowed }) => (allowed ? { success: true } : { success: false })
)

const noteParams = z.object({ noteId: z.number() })
const noteData = z.object({ text: z.string() })
const noteContract = defineSubContract('bindingTestNote', {
    update: { params: noteParams, data: noteData },
    // The same schemas as the update's, which only the entry's key tells apart.
    twin: { params: noteParams, data: noteData },
    destroy: { params: noteParams },
})
const noteOperations = {
    update: defineSubOperation(noteContract.update, { operation: ({ data }) => data.text }),
    twin: defineSubOperation(noteContract.twin, { operation: ({ data }) => data.text }),
    destroy: defineSubOperation(noteContract.destroy, { operation: () => undefined }),
}

const contract = defineContract('bindingTest', {
    create: { data: z.object({ name: z.string() }), authorizer: Require.nothing() },
    rename: { params: z.object({ id: z.number() }), data: z.object({ name: z.string() }), authorizer: allowedByData },
    destroyAll: { authorizer: Require.nothing() },
    // A plain entry of the same schemas as a note's update.
    plainNote: { params: noteParams, data: noteData, authorizer: Require.nothing() },
    notes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: allowedByData, twin: allowedByData, destroy: Require.nothing() },
    }),
    otherNotes: noteContract.implement({
        implementationParams: z.object({ otherId: z.string() }),
        authorizers: { update: Require.nothing(), twin: Require.nothing(), destroy: Require.nothing() },
    }),
    // An owner given no action for one entry, the twin.
    partialNotes: noteContract.implement({
        implementationParams: z.object({ ownerId: z.number() }),
        authorizers: { update: Require.nothing(), twin: Require.nothing(), destroy: Require.nothing() },
    }),
    // An owner with nothing to bind: no implementation params, and no authorizer that needs data.
    freeNotes: noteContract.implement({
        authorizers: { update: Require.nothing(), twin: Require.nothing(), destroy: Require.nothing() },
    }),
    // The same, given no action for the twin.
    freePartialNotes: noteContract.implement({
        authorizers: { update: Require.nothing(), twin: Require.nothing(), destroy: Require.nothing() },
    }),
})
const capabilities = defineCapabilities(contract, {
    create: makeAction(defineOperation(contract.create, { operation: ({ data }) => data.name })),
    rename: makeAction(defineOperation(contract.rename, {
        authorizerData: () => ({ allowed: true }),
        operation: ({ data }) => data.name,
    })),
    destroyAll: makeAction(defineOperation(contract.destroyAll, { operation: () => undefined })),
    plainNote: makeAction(defineOperation(contract.plainNote, { operation: ({ data }) => data.text })),
    notes: {
        update: makeAction(noteOperations.update.implement(contract.notes.update, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
        twin: makeAction(noteOperations.twin.implement(contract.notes.twin, {
            authorizerData: () => ({ allowed: true }),
            ownershipCheck: () => true,
        })),
        destroy: makeAction(noteOperations.destroy.implement(contract.notes.destroy, { ownershipCheck: () => true })),
    },
    otherNotes: {
        update: makeAction(noteOperations.update.implement(contract.otherNotes.update, { ownershipCheck: () => true })),
        twin: makeAction(noteOperations.twin.implement(contract.otherNotes.twin, { ownershipCheck: () => true })),
        destroy: makeAction(noteOperations.destroy.implement(contract.otherNotes.destroy, { ownershipCheck: () => true })),
    },
    partialNotes: {
        update: makeAction(noteOperations.update.implement(contract.partialNotes.update, { ownershipCheck: () => true })),
        destroy: makeAction(noteOperations.destroy.implement(contract.partialNotes.destroy, { ownershipCheck: () => true })),
    },
    freeNotes: {
        update: makeAction(noteOperations.update.implement(contract.freeNotes.update, { ownershipCheck: () => true })),
        twin: makeAction(noteOperations.twin.implement(contract.freeNotes.twin, { ownershipCheck: () => true })),
        destroy: makeAction(noteOperations.destroy.implement(contract.freeNotes.destroy, { ownershipCheck: () => true })),
    },
    freePartialNotes: {
        update: makeAction(
            noteOperations.update.implement(contract.freePartialNotes.update, { ownershipCheck: () => true }),
        ),
        destroy: makeAction(
            noteOperations.destroy.implement(contract.freePartialNotes.destroy, { ownershipCheck: () => true }),
        ),
    },
})
const clientCapabilities = ClientCapabilities.from(capabilities)
const freeNotes = ClientCapabilities.under(clientCapabilities, 'freeNotes')
const freeNoteUpdate = ClientCapabilities.under(freeNotes, 'update')
const freePartialNotes = ClientCapabilities.under(clientCapabilities, 'freePartialNotes')

// Plain forms.

const CreateSubmitter = Submitter.fromCapability({
    capability: capabilities.create,
}, ({ Field }) => (props: { heading: string }) => (
    <Field kind="string" name="name" label={props.heading} />
))
const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))
const DestroyAllSubmitter = Submitter.fromCapability({ capability: capabilities.destroyAll })

const renameBound = Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })
const renameAuthorizerBound = Submitter.bind(RenameSubmitter, { authorizerData: { allowed: true } })

export const plain = <>
    {/* A submitter that needs nothing is taken as it is. */}
    <Form.Form submitter={DestroyAllSubmitter} />
    <Form.Form submitter={CreateSubmitter} props={{ heading: 'Navn' }} defaultValues={{ name: 'a' }} />
    <Form.Form submitter={renameBound} submitText="Lagre" editMode="overlay" />
    {/* In two stages: the authorizer's data where the page has it, the params where the form is. */}
    <Form.Form submitter={Submitter.bind(renameAuthorizerBound, { params: { id: 1 } })} />
    {/* A gate takes one whose authorizer's data is bound, with or without its params. */}
    <Form.Allowed submitter={renameAuthorizerBound}>knapp</Form.Allowed>
    <Form.Editable submitter={renameBound} overlay>knapp</Form.Editable>
    <Form.Allowed submitter={DestroyAllSubmitter}>knapp</Form.Allowed>
    <Form.Allowed anyOf={[renameAuthorizerBound, DestroyAllSubmitter]}>knapp</Form.Allowed>

    {/* @ts-expect-error -- the params forgotten: Form.Form takes a submitter with nothing left to bind */}
    <Form.Form submitter={renameAuthorizerBound} />
    {/* @ts-expect-error -- nothing bound at all */}
    <Form.Form submitter={RenameSubmitter} />
    {/* @ts-expect-error -- the params are not given at the tag */}
    <Form.Form submitter={renameBound} params={{ id: 1 }} />
    {/* @ts-expect-error -- nor the authorizer's data */}
    <Form.Form submitter={renameBound} authorizerData={{ allowed: true }} />
    {/* @ts-expect-error -- nor implementation params */}
    <Form.Form submitter={renameBound} implementationParams={{ ownerId: 1 }} />
    {/* @ts-expect-error -- nor at a gate */}
    <Form.Allowed submitter={renameAuthorizerBound} authorizerData={{ allowed: true }}>knapp</Form.Allowed>
    {/* @ts-expect-error -- a gate takes no submitter whose authorizer's data is still to bind */}
    <Form.Allowed submitter={RenameSubmitter}>knapp</Form.Allowed>
    {/* @ts-expect-error -- nor with only the params bound */}
    <Form.Editable submitter={Submitter.bind(RenameSubmitter, { params: { id: 1 } })}>knapp</Form.Editable>
    {/* @ts-expect-error -- nor among several */}
    <Form.Allowed anyOf={[RenameSubmitter]}>knapp</Form.Allowed>
    {/* @ts-expect-error -- the form's own values are given at the tag, and required */}
    <Form.Form submitter={CreateSubmitter} />
    {/* @ts-expect-error -- and the defaults are held to the schema */}
    <Form.Form submitter={renameBound} defaultValues={{ name: 3 }} />
</>

declare const everyKey: Record<string, never>

export const refusedBindings = [
    // @ts-expect-error -- values whose keys are not known one by one, of which none could be told bound
    Submitter.bind(RenameSubmitter, everyKey),
    // @ts-expect-error -- bound twice: the params are bound already
    Submitter.bind(renameBound, { params: { id: 2 } }),
    // @ts-expect-error -- and so is the authorizer's data
    Submitter.bind(renameAuthorizerBound, { authorizerData: { allowed: true } }),
    // @ts-expect-error -- a submitter that needs nothing is given nothing
    Submitter.bind(DestroyAllSubmitter, { params: {} }),
    // @ts-expect-error -- held to the params' type
    Submitter.bind(RenameSubmitter, { params: { id: 'a' } }),
    Submitter.bind(RenameSubmitter, {
        params: { id: 1 },
        // @ts-expect-error -- and to the authorizer's
        authorizerData: { allowed: 'yes' },
    }),
]

// A sub-service: its form of an entry, given an owner's bound capability by its component, which names no owner.

const UpdateNoteSubmitter = Submitter.fromContract({ entry: noteContract.update }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
const DestroyNoteSubmitter = Submitter.fromContract({ entry: noteContract.destroy })
const TwinNoteSubmitter = Submitter.fromContract({ entry: noteContract.twin }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
const PlainNoteSubmitter = Submitter.fromCapability({ capability: capabilities.plainNote }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))

/** The client component that mounts the form. */
function NoteEditor({ noteId, capability }: {
    noteId: number,
    capability: ClientCapabilities.Of<typeof noteContract.update>,
}) {
    const submitter = Submitter.setCapability(UpdateNoteSubmitter, capability)
    // @ts-expect-error -- the form of another entry
    void Submitter.setCapability(DestroyNoteSubmitter, capability)
    // @ts-expect-error -- the twin's form, which would submit through the twin's action
    void Submitter.setCapability(TwinNoteSubmitter, capability)
    // @ts-expect-error -- and given the update's capability with nothing to bind
    void Submitter.setCapability(TwinNoteSubmitter, freeNoteUpdate)
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={Submitter.bind(submitter, { params: { noteId } })} defaultValues={{ text: 'Hei' }} />
        {/* @ts-expect-error -- the params forgotten */}
        <Form.Form submitter={submitter} />
        {/* @ts-expect-error -- held to the entry's params */}
        <Form.Form submitter={Submitter.bind(submitter, { params: { id: noteId } })} />
        {/* @ts-expect-error -- the owner's authorizer's data was bound by the owner */}
        <Form.Form submitter={Submitter.bind(submitter, { params: { noteId }, authorizerData: { allowed: true } })} />
    </Form.Editable>
}

/** A component handed a form implemented already, with its params still to bind. */
function NoteDestroyer({ noteId, submitter }: {
    noteId: number,
    submitter: Submitter.WithCapability<typeof DestroyNoteSubmitter>,
}) {
    return <>
        <Form.Form submitter={Submitter.bind(submitter, { params: { noteId } })} />
        {/* @ts-expect-error -- its params forgotten */}
        <Form.Form submitter={submitter} />
    </>
}

/** A component handed the update's form implemented already. */
function NoteUpdater({ noteId, submitter }: {
    noteId: number,
    submitter: Submitter.WithCapability<typeof UpdateNoteSubmitter>,
}) {
    return <Form.Form submitter={Submitter.bind(submitter, { params: { noteId } })} />
}

/** A client component that calls the twin. */
function TwinEditor({ noteId, capability }: {
    noteId: number,
    capability: ClientCapabilities.Of<typeof noteContract.twin>,
}) {
    return <Form.Form submitter={Submitter.bind(Submitter.setCapability(TwinNoteSubmitter, capability), {
        params: { noteId },
    })} />
}

/** A server component, which steps down to the part its child asks for and reads nothing. It calls every entry. */
function Notes({ noteId, owned }: {
    noteId: number,
    owned: ClientCapabilities.Of<typeof noteContract>,
}) {
    return <>
        <NoteEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'update')} />
        <NoteDestroyer
            noteId={noteId}
            submitter={Submitter.setCapability(DestroyNoteSubmitter, ClientCapabilities.under(owned, 'destroy'))}
        />
        <NoteUpdater
            noteId={noteId}
            submitter={Submitter.setCapability(UpdateNoteSubmitter, ClientCapabilities.under(owned, 'update'))}
        />
        {/* @ts-expect-error -- another entry's capability */}
        <NoteEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'destroy')} />
        {/* @ts-expect-error -- a twin entry of the same schemas */}
        <NoteEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'twin')} />
        {/* @ts-expect-error -- the group where one entry is asked for */}
        <NoteEditor noteId={noteId} capability={owned} />
        <NoteDestroyer
            noteId={noteId}
            // @ts-expect-error -- another entry's form where one is asked for
            submitter={Submitter.setCapability(UpdateNoteSubmitter, ClientCapabilities.under(owned, 'update'))}
        />
        <NoteUpdater
            noteId={noteId}
            // @ts-expect-error -- a twin entry's form of the same schemas
            submitter={Submitter.setCapability(TwinNoteSubmitter, ClientCapabilities.under(owned, 'twin'))}
        />
        {/* @ts-expect-error -- a plain form of the same schemas */}
        <NoteUpdater noteId={noteId} submitter={Submitter.bind(PlainNoteSubmitter, {})} />
    </>
}

const notesBound = ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
    implementationParams: { ownerId: 1 },
    authorizerData: { update: { allowed: true }, twin: { allowed: true } },
})
const notesParamsBound = ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
    implementationParams: { ownerId: 1 },
})

export const bound = <>
    <Notes noteId={1} owned={notesBound} />
    <Notes
        noteId={1}
        owned={ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'otherNotes'), {
            implementationParams: { otherId: 'a' },
        })}
    />
    {/* An owner with nothing to bind hands its capabilities over stepped down to, with nothing bound. */}
    <Notes noteId={1} owned={freeNotes} />
    <NoteEditor noteId={1} capability={freeNoteUpdate} />
    {/* Stepped down from the service's whole object before anything is bound, and bound at the entry. */}
    <NoteEditor
        noteId={1}
        capability={ClientCapabilities.bind(
            ClientCapabilities.under(ClientCapabilities.under(clientCapabilities, 'notes'), 'update'),
            {
                implementationParams: { ownerId: 1 },
                authorizerData: { allowed: true },
            },
        )}
    />
    {/* The authorizer's data bound below the page, once the place knows it. */}
    <NoteEditor
        noteId={1}
        capability={ClientCapabilities.bind(ClientCapabilities.under(notesParamsBound, 'update'), {
            authorizerData: { allowed: true },
        })}
    />

    {/* @ts-expect-error -- an unbound one: the owner's authorizer needs data, and its implementation needs params */}
    <Notes noteId={1} owned={ClientCapabilities.under(clientCapabilities, 'notes')} />
    <NoteEditor
        noteId={1}
        // @ts-expect-error -- an unbound one: its entry stepped down to with nothing bound
        capability={ClientCapabilities.under(ClientCapabilities.under(clientCapabilities, 'notes'), 'update')}
    />
    {/* @ts-expect-error -- the capabilities as the service gives them, which ClientCapabilities.from did not make */}
    <Notes noteId={1} owned={capabilities.freeNotes} />
    {/* @ts-expect-error -- and an entry of them */}
    <NoteEditor noteId={1} capability={capabilities.freeNotes.update} />
    {/* @ts-expect-error -- the authorizer's data still to bind */}
    <Notes noteId={1} owned={notesParamsBound} />
    {/* @ts-expect-error -- and of the part */}
    <NoteEditor noteId={1} capability={ClientCapabilities.under(notesParamsBound, 'update')} />
    {/* @ts-expect-error -- the implementation params still to bind */}
    <Notes noteId={1} owned={ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        authorizerData: { update: { allowed: true }, twin: { allowed: true } },
    })} />
    {/* @ts-expect-error -- a plain capability where an entry's is asked for */}
    <NoteEditor noteId={1} capability={ClientCapabilities.under(clientCapabilities, 'plainNote')} />
</>

/** A server component that names the entries it calls, so the twin, which it does not, is refused inside. */
function UpdatingNotes({ noteId, owned }: {
    noteId: number,
    owned: ClientCapabilities.Of<typeof noteContract, 'update' | 'destroy'>,
}) {
    // @ts-expect-error -- an entry the component does not name is not called
    useAction(ClientCapabilities.under(owned, 'twin'))
    // @ts-expect-error -- nor given its form
    void Submitter.setCapability(TwinNoteSubmitter, ClientCapabilities.under(owned, 'twin'))
    return <>
        <NoteEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'update')} />
        <NoteDestroyer
            noteId={noteId}
            submitter={Submitter.setCapability(DestroyNoteSubmitter, ClientCapabilities.under(owned, 'destroy'))}
        />
        {/* @ts-expect-error -- nor handed to a component that calls it */}
        <TwinEditor noteId={noteId} capability={ClientCapabilities.under(owned, 'twin')} />
        {/* @ts-expect-error -- nor handed whole to one that calls every entry */}
        <Notes noteId={noteId} owned={owned} />
    </>
}

const partialNotesBound = ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'partialNotes'), {
    implementationParams: { ownerId: 1 },
})

/** An owner given no action for an entry binds its capabilities whole, and the entry is refused where it is called. */
export function PartialNotes() {
    // @ts-expect-error -- an entry given no action is never called
    useAction(ClientCapabilities.under(partialNotesBound, 'twin'))
    // @ts-expect-error -- nor given its form
    void Submitter.setCapability(TwinNoteSubmitter, ClientCapabilities.under(partialNotesBound, 'twin'))
    // @ts-expect-error -- nor called with nothing to bind
    useAction(ClientCapabilities.under(freePartialNotes, 'twin'))
    useAction(ClientCapabilities.under(freePartialNotes, 'update'))
    return <>
        {/* An entry the component does not name may be without an action. */}
        <UpdatingNotes noteId={1} owned={partialNotesBound} />
        <UpdatingNotes noteId={1} owned={freePartialNotes} />
        <UpdatingNotes noteId={1} owned={notesBound} />
        <UpdatingNotes noteId={1} owned={freeNotes} />
        {/* @ts-expect-error -- the twin, which Notes calls, was given no action */}
        <Notes noteId={1} owned={partialNotesBound} />
        {/* @ts-expect-error -- and so with nothing to bind */}
        <Notes noteId={1} owned={freePartialNotes} />
        {/* @ts-expect-error -- and one entry, which is always called */}
        <TwinEditor noteId={1} capability={ClientCapabilities.under(partialNotesBound, 'twin')} />
        {/* @ts-expect-error -- also with nothing to bind */}
        <TwinEditor noteId={1} capability={ClientCapabilities.under(freePartialNotes, 'twin')} />
        <TwinEditor noteId={1} capability={ClientCapabilities.under(notesBound, 'twin')} />
    </>
}

export const refusedOwnerBindings = [
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- the authorizer's data forgotten for one key
        authorizerData: { update: { allowed: true } },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- the data of an authorizer that needs none
        authorizerData: { update: { allowed: true }, twin: { allowed: true }, destroy: { allowed: true } },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'notes'), {
        // @ts-expect-error -- another owner's implementation params
        implementationParams: { otherId: 'a' },
    }),
    // @ts-expect-error -- bound twice
    ClientCapabilities.bind(notesBound, { implementationParams: { ownerId: 2 } }),
    // @ts-expect-error -- nothing to bind
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'freeNotes'), { implementationParams: {} }),
    // @ts-expect-error -- params of a group, which has none of its own
    ClientCapabilities.bind(notesBound, { params: { noteId: 1 } }),
    ClientCapabilities.bind(ClientCapabilities.from({ mine: capabilities.notes, theirs: capabilities.otherNotes }), {
        // @ts-expect-error -- capabilities that take different implementation params are bound apart
        implementationParams: { ownerId: 1 },
    }),
    // @ts-expect-error -- a key the sub-contract does not have
    ClientCapabilities.under(notesBound, 'nope'),
    // @ts-expect-error -- an entry is no group, so there is nothing under it
    ClientCapabilities.under(ClientCapabilities.under(notesBound, 'update'), 'params'),
    // @ts-expect-error -- the service's capabilities as it gives them, which ClientCapabilities.from did not make
    ClientCapabilities.under(capabilities, 'notes'),
    // @ts-expect-error -- and so are they bound
    ClientCapabilities.bind(capabilities.notes, { implementationParams: { ownerId: 1 } }),
    // @ts-expect-error -- a submitter is bound with Submitter.bind
    ClientCapabilities.bind(RenameSubmitter, { params: { id: 1 } }),
    // @ts-expect-error -- and it is no group to step down in
    ClientCapabilities.under(RenameSubmitter, 'params'),
    // @ts-expect-error -- client capabilities are not bound with Submitter.bind
    Submitter.bind(ClientCapabilities.under(clientCapabilities, 'notes'), { implementationParams: { ownerId: 1 } }),
    // @ts-expect-error -- nor an entry of them
    Submitter.bind(ClientCapabilities.under(clientCapabilities, 'rename'), { authorizerData: { allowed: true } }),
]

// The real article and its cms image, under news, whose implementation takes params and whose authorizers need data, and
// under the cabin, whose implementation takes none and only the images' authorizers need data. No component names the owner.

const UpdateCmsImageSubmitter = Submitter.fromContract({ entry: cmsImageContract.update }, ({ Field }) => (
    <Field kind="hidden" name="imageId" label="Bilde" />
))

function CmsImage({ cmsImageId, capability }: {
    cmsImageId: number,
    capability: ClientCapabilities.Of<typeof cmsImageContract.update>,
}) {
    const submitter = Submitter.setCapability(UpdateCmsImageSubmitter, capability)
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={Submitter.bind(submitter, { params: { cmsImageId } })} defaultValues={{ imageId: 1 }} />
    </Form.Editable>
}

function ArticleSection({ capabilities: section }: { capabilities: ClientCapabilities.Of<typeof articleSectionContract> }) {
    return <CmsImage cmsImageId={1} capability={ClientCapabilities.under(section, 'cmsImage')} />
}

function Article({ capabilities: article }: { capabilities: ClientCapabilities.Of<typeof articleContract> }) {
    return <>
        <CmsImage cmsImageId={1} capability={ClientCapabilities.under(article, 'coverImage')} />
        <ArticleSection capabilities={ClientCapabilities.under(article, 'sections')} />
    </>
}

/** A section's image alone, which names the one entry of the group it holds that it calls. */
function SectionImage({ capabilities: section }: {
    capabilities: ClientCapabilities.Of<typeof articleSectionContract, 'cmsImage'>,
}) {
    return <CmsImage cmsImageId={1} capability={ClientCapabilities.under(section, 'cmsImage')} />
}

/** The article's images alone: its cover, and in its sections only theirs. */
function ArticleImages({ capabilities: article }: {
    capabilities: ClientCapabilities.Of<typeof articleContract, 'coverImage' | 'sections.cmsImage'>,
}) {
    return <>
        <CmsImage cmsImageId={1} capability={ClientCapabilities.under(article, 'coverImage')} />
        <SectionImage capabilities={ClientCapabilities.under(article, 'sections')} />
        {/* @ts-expect-error -- the sections' other entries are not named here, and ArticleSection calls them all */}
        <ArticleSection capabilities={ClientCapabilities.under(article, 'sections')} />
    </>
}

/** The article's images, which also reads through the article's update, which it does not name. */
function ArticleImagesReading({ capabilities: article }: {
    capabilities: ClientCapabilities.Of<typeof articleContract, 'coverImage' | 'sections.cmsImage'>,
}) {
    // @ts-expect-error -- the article's own update is not named here, so it is not called
    useAction(ClientCapabilities.under(article, 'update'))
    return <ArticleImages capabilities={article} />
}

const entry = { visibility: EMPTY_VISIBILITY }
const image = { ...entry, linkedImageCollection: null }
const sectionsData = {
    update: entry,
    addPart: entry,
    removePart: entry,
    cmsParagraph: entry,
    cmsImage: image,
    cmsLink: entry,
}
const articleData = { update: entry, addSection: entry, reorderSections: entry }
const newsArticle = ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
    implementationParams: { newsId: 1 },
    authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
})
const cabinArticle = ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
    authorizerData: { coverImage: { linkedImageCollection: null }, sections: { cmsImage: { linkedImageCollection: null } } },
})

const newsSections = ClientCapabilities.under(newsArticle, 'sections')

export const articles = <>
    <Article capabilities={newsArticle} />
    <Article capabilities={cabinArticle} />
    <ArticleSection capabilities={ClientCapabilities.under(newsArticle, 'sections')} />
    <CmsImage cmsImageId={1} capability={ClientCapabilities.under(newsArticle, 'coverImage')} />
    <CmsImage
        cmsImageId={1}
        capability={ClientCapabilities.under(ClientCapabilities.under(cabinArticle, 'sections'), 'cmsImage')}
    />
    <ArticleImages capabilities={newsArticle} />
    <ArticleImagesReading capabilities={newsArticle} />
    <ArticleImages capabilities={cabinArticle} />
    <SectionImage capabilities={ClientCapabilities.under(cabinArticle, 'sections')} />

    {/* @ts-expect-error -- the sections' capabilities where the article's are asked for */}
    <Article capabilities={ClientCapabilities.under(newsArticle, 'sections')} />
    {/* @ts-expect-error -- the article's where the sections' are asked for */}
    <ArticleSection capabilities={newsArticle} />
    {/* @ts-expect-error -- another entry's capability handed to the cms image: the article's update */}
    <CmsImage cmsImageId={1} capability={ClientCapabilities.under(newsArticle, 'update')} />
    {/* @ts-expect-error -- the section's update, of another sub-contract */}
    <CmsImage cmsImageId={1} capability={ClientCapabilities.under(newsSections, 'update')} />
    <CmsImage
        cmsImageId={1}
        // @ts-expect-error -- an unbound one: the owner's capability with nothing bound
        capability={ClientCapabilities.under(ClientCapabilities.under(newsClientCapabilities, 'article'), 'coverImage')}
    />
    {/* @ts-expect-error -- the cabin's with nothing bound, whose image authorizer needs data */}
    <Article capabilities={ClientCapabilities.under(cabinArticleClientCapabilities, 'article')} />
</>

export const refusedArticleBindings = [
    ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
        implementationParams: { newsId: 1 },
        // @ts-expect-error -- the authorizer's data forgotten for one key, the cover image
        authorizerData: { ...articleData, sections: sectionsData },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'article'), {
        implementationParams: { newsId: 1 },
        // @ts-expect-error -- the images' authorizers need the linked image's collection too
        authorizerData: { ...articleData, coverImage: entry, sections: sectionsData },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(cabinArticleClientCapabilities, 'article'), {
        // @ts-expect-error -- the cabin's implementation takes no implementation params
        implementationParams: { newsId: 1 },
    }),
    // @ts-expect-error -- bound twice
    ClientCapabilities.bind(newsArticle, { implementationParams: { newsId: 2 } }),
]

// A capability that is no form, in the same bound object: a manual chat space's read of those who can be added. The
// owner's capabilities are bound whole, so the authorizer's data of every entry whose authorizer needs data is given, also
// of the reads that no form and no `useAction` here calls (read, readMembers, readRooms).

const ofAdmins = { adminUserIds: [1] }
const usedBySpaceAdmin = {
    readAddableUsers: ofAdmins,
    addMembers: ofAdmins,
    removeMembers: ofAdmins,
    createRoom: ofAdmins,
    updateRoom: ofAdmins,
    destroyRoom: ofAdmins,
    addRoomMembers: ofAdmins,
    removeRoomMembers: ofAdmins,
}
const manualSpace = ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
    authorizerData: { ...usedBySpaceAdmin, read: ofAdmins, readMembers: ofAdmins, readRooms: ofAdmins },
})

export const refusedSpaceBindings = [
    ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {
        // @ts-expect-error -- the reads no form calls need their authorizer data too
        authorizerData: usedBySpaceAdmin,
    }),
]

/** The entries the space admin calls: its forms and its read of those who can be added. */
type CalledBySpaceAdmin =
    | 'readAddableUsers'
    | 'addMembers'
    | 'removeMembers'
    | 'createRoom'
    | 'updateRoom'
    | 'destroyRoom'
    | 'addRoomMembers'
    | 'removeRoomMembers'

function SpaceAdmin({ capabilities: space }: {
    capabilities: ClientCapabilities.Of<typeof chatSpaceContract, CalledBySpaceAdmin>,
}) {
    useAction(ClientCapabilities.under(space, 'readAddableUsers'))
    // @ts-expect-error -- read is not named here, so it is not called
    useAction(ClientCapabilities.under(space, 'read'))
    return null
}

/** A component that also reads the space. */
function SpaceReader({ capabilities: space }: {
    capabilities: ClientCapabilities.Of<typeof chatSpaceContract, CalledBySpaceAdmin | 'read'>,
}) {
    useAction(ClientCapabilities.under(space, 'read'))
    return null
}

export const spaces = <>
    <SpaceAdmin capabilities={manualSpace} />
    {/* @ts-expect-error -- the manual space was given no action for read */}
    <SpaceReader capabilities={manualSpace} />
</>

export function SpaceReads() {
    const readable = useAction(ClientCapabilities.under(manualSpace, 'readAddableUsers'))
    void readable.run({ params: {
        spaceId: 1,
        paging: { page: { page: 0, pageSize: 10, cursor: null }, details: { groups: [], partOfName: '' } },
    } }).then(read => read.success && read.data.forEach(user => user.id))
    // @ts-expect-error -- its params are given to run
    void readable.run({})
    useAction(
        // @ts-expect-error -- the owner's capability with nothing bound
        ClientCapabilities.under(
            ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'),
            'readAddableUsers',
        ),
    )
    useAction(
        // @ts-expect-error -- and a bound one whose authorizer data is still to bind is refused
        ClientCapabilities.under(
            ClientCapabilities.bind(ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'), {}),
            'readAddableUsers',
        ),
    )
    useAction(
        // @ts-expect-error -- nor is it given its authorizer data beside it, as a plain capability is
        ClientCapabilities.under(
            ClientCapabilities.under(manualChatSpaceClientCapabilities, 'chatSpace'),
            'readAddableUsers',
        ),
        {
            authorizerData: ofAdmins,
        },
    )
    return null
}

/** A plain capability through useAction, given its authorizer's data beside it. */
export function PlainRead() {
    const rename = useAction(capabilities.rename, { authorizerData: { allowed: true } })
    void rename.run({ params: { id: 1 }, data: { name: 'a' } })
    // @ts-expect-error -- the authorizer's data forgotten
    useAction(capabilities.rename, {})
    // @ts-expect-error -- a plain capability is given its owner's values beside it, also when it needs none
    useAction(capabilities.create)
    // @ts-expect-error -- and so is a real read of src
    useAction(applicationPeriodCapabilities.readNumberOfApplications)
    return null
}

/** The client capability of a plain entry, stepped down to and bound as an owner's is. */
export function PlainEntries() {
    const renameEntry = ClientCapabilities.under(clientCapabilities, 'rename')
    const rename = useAction(ClientCapabilities.bind(renameEntry, { authorizerData: { allowed: true } }))
    void rename.run({ params: { id: 1 }, data: { name: 'a' } }).then(result => {
        const name: string | undefined = result.success ? result.data : undefined
        // @ts-expect-error -- what the action gives is a string
        const count: number | undefined = result.success ? result.data : undefined
        return [name, count]
    })
    // @ts-expect-error -- its params are given to run
    void rename.run({ data: { name: 'a' } })
    // @ts-expect-error -- and its data as its schema takes it
    void rename.run({ params: { id: 1 }, data: { name: 1 } })
    // One whose authorizer needs no data has nothing to bind, and one with no schema is run with nothing.
    const destroyAll = useAction(ClientCapabilities.under(clientCapabilities, 'destroyAll'))
    void destroyAll.run({})
    // @ts-expect-error -- and is given no params
    void destroyAll.run({ params: { id: 1 } })
    // @ts-expect-error -- the authorizer's data still to bind
    useAction(renameEntry)
    // @ts-expect-error -- authorizer data of another shape
    ClientCapabilities.bind(renameEntry, { authorizerData: { allowed: 1 } })
    ClientCapabilities.bind(ClientCapabilities.under(clientCapabilities, 'create'), {
        // @ts-expect-error -- authorizer data where the authorizer needs none
        authorizerData: { allowed: true },
    })
    // @ts-expect-error -- implementation params, which a plain entry never takes
    ClientCapabilities.bind(renameEntry, { implementationParams: { ownerId: 1 } })
    // @ts-expect-error -- a plain capability that ClientCapabilities did not make
    ClientCapabilities.bind(capabilities.rename, { authorizerData: { allowed: true } })
    // @ts-expect-error -- nothing stands under an entry
    ClientCapabilities.under(renameEntry, 'params')
    // @ts-expect-error -- a group is no entry
    useAction(ClientCapabilities.under(clientCapabilities, 'freeNotes'))
    // @ts-expect-error -- a plain entry's client capability is given no sub-service's form
    void Submitter.setCapability(UpdateNoteSubmitter, ClientCapabilities.under(clientCapabilities, 'plainNote'))
    return null
}
