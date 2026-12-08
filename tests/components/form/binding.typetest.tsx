import { Form } from '@/components/Form/Declared/Form'
import useAction from '@/hooks/useAction'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { applicationPeriodCapabilities } from '@/capabilities/applications/periods/capabilities'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { newsCapabilities } from '@/capabilities/news/capabilities'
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
    // An owner with nothing to bind: no implementation params, and no rule that needs data.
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

// Plain forms.

const CreateSubmitter = Form.Submitter({ capability: capabilities.create }, ({ Field }) => (props: { heading: string }) => (
    <Field kind="string" name="name" label={props.heading} />
))
const RenameSubmitter = Form.Submitter({ capability: capabilities.rename }, ({ Field }) => (
    <Field kind="string" name="name" label="Navn" />
))
const DestroyAllSubmitter = Form.Submitter({ capability: capabilities.destroyAll })

const renameBound = Form.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })
const renameRuleBound = Form.bind(RenameSubmitter, { authorizerData: { allowed: true } })

export const plain = <>
    {/* A submitter that needs nothing is taken as it is. */}
    <Form.Form submitter={DestroyAllSubmitter} />
    <Form.Form submitter={CreateSubmitter} props={{ heading: 'Navn' }} defaultValues={{ name: 'a' }} />
    <Form.Form submitter={renameBound} submitText="Lagre" editMode="overlay" />
    {/* In two stages: the rule's data where the page has it, the params where the form is. */}
    <Form.Form submitter={Form.bind(renameRuleBound, { params: { id: 1 } })} />
    {/* A gate takes one whose rule's data is bound, with or without its params. */}
    <Form.Allowed submitter={renameRuleBound}>knapp</Form.Allowed>
    <Form.Editable submitter={renameBound} overlay>knapp</Form.Editable>
    <Form.Allowed submitter={DestroyAllSubmitter}>knapp</Form.Allowed>
    <Form.Allowed anyOf={[renameRuleBound, DestroyAllSubmitter]}>knapp</Form.Allowed>

    {/* @ts-expect-error -- the params forgotten: Form.Form takes a submitter with nothing left to bind */}
    <Form.Form submitter={renameRuleBound} />
    {/* @ts-expect-error -- nothing bound at all */}
    <Form.Form submitter={RenameSubmitter} />
    {/* @ts-expect-error -- the params are not given at the tag */}
    <Form.Form submitter={renameBound} params={{ id: 1 }} />
    {/* @ts-expect-error -- nor the rule's data */}
    <Form.Form submitter={renameBound} authorizerData={{ allowed: true }} />
    {/* @ts-expect-error -- nor implementation params */}
    <Form.Form submitter={renameBound} implementationParams={{ ownerId: 1 }} />
    {/* @ts-expect-error -- nor at a gate */}
    <Form.Allowed submitter={renameRuleBound} authorizerData={{ allowed: true }}>knapp</Form.Allowed>
    {/* @ts-expect-error -- a gate takes no submitter whose rule's data is still to bind */}
    <Form.Allowed submitter={RenameSubmitter}>knapp</Form.Allowed>
    {/* @ts-expect-error -- nor with only the params bound */}
    <Form.Editable submitter={Form.bind(RenameSubmitter, { params: { id: 1 } })}>knapp</Form.Editable>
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
    Form.bind(RenameSubmitter, everyKey),
    // @ts-expect-error -- bound twice: the params are bound already
    Form.bind(renameBound, { params: { id: 2 } }),
    // @ts-expect-error -- and so is the rule's data
    Form.bind(renameRuleBound, { authorizerData: { allowed: true } }),
    // @ts-expect-error -- a submitter that needs nothing is given nothing
    Form.bind(DestroyAllSubmitter, { params: {} }),
    // @ts-expect-error -- held to the params' type
    Form.bind(RenameSubmitter, { params: { id: 'a' } }),
    Form.bind(RenameSubmitter, {
        params: { id: 1 },
        // @ts-expect-error -- and to the rule's
        authorizerData: { allowed: 'yes' },
    }),
]

// A sub-service: its form of an entry, given an owner's bound capability by its component, which names no owner.

const UpdateNoteSubSubmitter = Form.SubSubmitter({ subContract: noteContract.update }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
const DestroyNoteSubSubmitter = Form.SubSubmitter({ subContract: noteContract.destroy })
const TwinNoteSubSubmitter = Form.SubSubmitter({ subContract: noteContract.twin }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))
const PlainNoteSubmitter = Form.Submitter({ capability: capabilities.plainNote }, ({ Field }) => (
    <Field kind="string" name="text" label="Tekst" />
))

/** The client component that mounts the form. */
function NoteEditor({ noteId, capability }: {
    noteId: number,
    capability: Form.BoundCapability<typeof noteContract.update>,
}) {
    const submitter = Form.implement(UpdateNoteSubSubmitter, capability)
    // @ts-expect-error -- the form of another entry
    void Form.implement(DestroyNoteSubSubmitter, capability)
    // @ts-expect-error -- the twin's form, which would submit through the twin's action
    void Form.implement(TwinNoteSubSubmitter, capability)
    // @ts-expect-error -- and given the update's capability as it is
    void Form.implement(TwinNoteSubSubmitter, capabilities.freeNotes.update)
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={Form.bind(submitter, { params: { noteId } })} defaultValues={{ text: 'Hei' }} />
        {/* @ts-expect-error -- the params forgotten */}
        <Form.Form submitter={submitter} />
        {/* @ts-expect-error -- held to the entry's params */}
        <Form.Form submitter={Form.bind(submitter, { params: { id: noteId } })} />
        {/* @ts-expect-error -- the owner's rule's data was bound by the owner */}
        <Form.Form submitter={Form.bind(submitter, { params: { noteId }, authorizerData: { allowed: true } })} />
    </Form.Editable>
}

/** A component handed a form implemented already, with its params still to bind. */
function NoteDestroyer({ noteId, submitter }: {
    noteId: number,
    submitter: Form.Implemented<typeof DestroyNoteSubSubmitter>,
}) {
    return <>
        <Form.Form submitter={Form.bind(submitter, { params: { noteId } })} />
        {/* @ts-expect-error -- its params forgotten */}
        <Form.Form submitter={submitter} />
    </>
}

/** A component handed the update's form implemented already. */
function NoteUpdater({ noteId, submitter }: {
    noteId: number,
    submitter: Form.Implemented<typeof UpdateNoteSubSubmitter>,
}) {
    return <Form.Form submitter={Form.bind(submitter, { params: { noteId } })} />
}

/** A client component that calls the twin. */
function TwinEditor({ noteId, capability }: {
    noteId: number,
    capability: Form.BoundCapability<typeof noteContract.twin>,
}) {
    return <Form.Form submitter={Form.bind(Form.implement(TwinNoteSubSubmitter, capability), { params: { noteId } })} />
}

/** A server component, which steps down to the part its child asks for and reads nothing. It calls every entry. */
function Notes({ noteId, owned }: {
    noteId: number,
    owned: Form.BoundCapabilities<typeof noteContract>,
}) {
    return <>
        <NoteEditor noteId={noteId} capability={Form.under(owned, 'update')} />
        <NoteDestroyer noteId={noteId} submitter={Form.implement(DestroyNoteSubSubmitter, Form.under(owned, 'destroy'))} />
        <NoteUpdater noteId={noteId} submitter={Form.implement(UpdateNoteSubSubmitter, Form.under(owned, 'update'))} />
        {/* @ts-expect-error -- another entry's capability */}
        <NoteEditor noteId={noteId} capability={Form.under(owned, 'destroy')} />
        {/* @ts-expect-error -- a twin entry of the same schemas */}
        <NoteEditor noteId={noteId} capability={Form.under(owned, 'twin')} />
        {/* @ts-expect-error -- the group where one entry is asked for */}
        <NoteEditor noteId={noteId} capability={owned} />
        {/* @ts-expect-error -- another entry's form where one is asked for */}
        <NoteDestroyer noteId={noteId} submitter={Form.implement(UpdateNoteSubSubmitter, Form.under(owned, 'update'))} />
        {/* @ts-expect-error -- a twin entry's form of the same schemas */}
        <NoteUpdater noteId={noteId} submitter={Form.implement(TwinNoteSubSubmitter, Form.under(owned, 'twin'))} />
        {/* @ts-expect-error -- a plain form of the same schemas */}
        <NoteUpdater noteId={noteId} submitter={Form.bind(PlainNoteSubmitter, {})} />
    </>
}

const notesBound = Form.bind(capabilities.notes, {
    implementationParams: { ownerId: 1 },
    authorizerData: { update: { allowed: true }, twin: { allowed: true } },
})
const notesParamsBound = Form.bind(capabilities.notes, { implementationParams: { ownerId: 1 } })

export const bound = <>
    <Notes noteId={1} owned={notesBound} />
    <Notes noteId={1} owned={Form.bind(capabilities.otherNotes, { implementationParams: { otherId: 'a' } })} />
    {/* An owner with nothing to bind hands its capabilities over as they are. */}
    <Notes noteId={1} owned={capabilities.freeNotes} />
    <NoteEditor noteId={1} capability={capabilities.freeNotes.update} />
    <NoteEditor noteId={1} capability={Form.under(capabilities.freeNotes, 'update')} />
    {/* The rule's data bound below the page, once the place knows it. */}
    <NoteEditor
        noteId={1}
        capability={Form.bind(Form.under(notesParamsBound, 'update'), { authorizerData: { allowed: true } })}
    />

    {/* @ts-expect-error -- an unbound one: the owner's rule needs data, and its implementation needs params */}
    <Notes noteId={1} owned={capabilities.notes} />
    {/* @ts-expect-error -- an unbound one: its capability as it is */}
    <NoteEditor noteId={1} capability={capabilities.notes.update} />
    {/* @ts-expect-error -- the rule's data still to bind */}
    <Notes noteId={1} owned={notesParamsBound} />
    {/* @ts-expect-error -- and of the part */}
    <NoteEditor noteId={1} capability={Form.under(notesParamsBound, 'update')} />
    {/* @ts-expect-error -- the implementation params still to bind */}
    <Notes noteId={1} owned={Form.bind(capabilities.notes, {
        authorizerData: { update: { allowed: true }, twin: { allowed: true } },
    })} />
    {/* @ts-expect-error -- a plain capability where an entry's is asked for */}
    <NoteEditor noteId={1} capability={capabilities.rename} />
</>

/** A server component that names the entries it calls, so the twin, which it does not, is refused inside. */
function UpdatingNotes({ noteId, owned }: {
    noteId: number,
    owned: Form.BoundCapabilities<typeof noteContract, 'update' | 'destroy'>,
}) {
    // @ts-expect-error -- an entry the component does not name is not called
    useAction(Form.under(owned, 'twin'))
    // @ts-expect-error -- nor given its form
    void Form.implement(TwinNoteSubSubmitter, Form.under(owned, 'twin'))
    return <>
        <NoteEditor noteId={noteId} capability={Form.under(owned, 'update')} />
        <NoteDestroyer noteId={noteId} submitter={Form.implement(DestroyNoteSubSubmitter, Form.under(owned, 'destroy'))} />
        {/* @ts-expect-error -- nor handed to a component that calls it */}
        <TwinEditor noteId={noteId} capability={Form.under(owned, 'twin')} />
        {/* @ts-expect-error -- nor handed whole to one that calls every entry */}
        <Notes noteId={noteId} owned={owned} />
    </>
}

const partialNotesBound = Form.bind(capabilities.partialNotes, { implementationParams: { ownerId: 1 } })

/** An owner given no action for an entry binds its capabilities whole, and the entry is refused where it is called. */
export function PartialNotes() {
    // @ts-expect-error -- an entry given no action is never called
    useAction(Form.under(partialNotesBound, 'twin'))
    // @ts-expect-error -- nor given its form
    void Form.implement(TwinNoteSubSubmitter, Form.under(partialNotesBound, 'twin'))
    // @ts-expect-error -- nor called as it is, with nothing to bind
    useAction(capabilities.freePartialNotes.twin)
    useAction(capabilities.freePartialNotes.update)
    return <>
        {/* An entry the component does not name may be without an action. */}
        <UpdatingNotes noteId={1} owned={partialNotesBound} />
        <UpdatingNotes noteId={1} owned={capabilities.freePartialNotes} />
        <UpdatingNotes noteId={1} owned={notesBound} />
        <UpdatingNotes noteId={1} owned={capabilities.freeNotes} />
        {/* @ts-expect-error -- the twin, which Notes calls, was given no action */}
        <Notes noteId={1} owned={partialNotesBound} />
        {/* @ts-expect-error -- and so with nothing to bind, handed over as it is */}
        <Notes noteId={1} owned={capabilities.freePartialNotes} />
        {/* @ts-expect-error -- and one entry, which is always called */}
        <TwinEditor noteId={1} capability={Form.under(partialNotesBound, 'twin')} />
        {/* @ts-expect-error -- also as it is */}
        <TwinEditor noteId={1} capability={capabilities.freePartialNotes.twin} />
        <TwinEditor noteId={1} capability={Form.under(notesBound, 'twin')} />
    </>
}

export const refusedOwnerBindings = [
    Form.bind(capabilities.notes, {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- the rule's data forgotten for one key
        authorizerData: { update: { allowed: true } },
    }),
    Form.bind(capabilities.notes, {
        implementationParams: { ownerId: 1 },
        // @ts-expect-error -- the data of a rule that needs none
        authorizerData: { update: { allowed: true }, twin: { allowed: true }, destroy: { allowed: true } },
    }),
    Form.bind(capabilities.notes, {
        // @ts-expect-error -- another owner's implementation params
        implementationParams: { otherId: 'a' },
    }),
    // @ts-expect-error -- bound twice
    Form.bind(notesBound, { implementationParams: { ownerId: 2 } }),
    // @ts-expect-error -- nothing to bind
    Form.bind(capabilities.freeNotes, { implementationParams: {} }),
    // @ts-expect-error -- params of a group, which has none of its own
    Form.bind(notesBound, { params: { noteId: 1 } }),
    Form.bind({ mine: capabilities.notes, theirs: capabilities.otherNotes }, {
        // @ts-expect-error -- capabilities that take different implementation params are bound apart
        implementationParams: { ownerId: 1 },
    }),
    // @ts-expect-error -- a key the sub-contract does not have
    Form.under(notesBound, 'nope'),
    // @ts-expect-error -- an entry is no group, so there is nothing under it
    Form.under(Form.under(notesBound, 'update'), 'params'),
    // @ts-expect-error -- an owner's capabilities with something to bind are bound before they are stepped down in
    Form.under(capabilities.notes, 'update'),
]

// The real article and its cms image, under news, whose implementation takes params and whose rules need data, and
// under the cabin, whose implementation takes none and only the images' rules need data. No component names the owner.

const UpdateCmsImageSubSubmitter = Form.SubSubmitter({ subContract: cmsImageContract.update }, ({ Field }) => (
    <Field kind="hidden" name="imageId" label="Bilde" />
))

function CmsImage({ cmsImageId, capability }: {
    cmsImageId: number,
    capability: Form.BoundCapability<typeof cmsImageContract.update>,
}) {
    const submitter = Form.implement(UpdateCmsImageSubSubmitter, capability)
    return <Form.Editable submitter={submitter} overlay>
        <Form.Form submitter={Form.bind(submitter, { params: { cmsImageId } })} defaultValues={{ imageId: 1 }} />
    </Form.Editable>
}

function ArticleSection({ capabilities: section }: { capabilities: Form.BoundCapabilities<typeof articleSectionContract> }) {
    return <CmsImage cmsImageId={1} capability={Form.under(section, 'cmsImage')} />
}

function Article({ capabilities: article }: { capabilities: Form.BoundCapabilities<typeof articleContract> }) {
    return <>
        <CmsImage cmsImageId={1} capability={Form.under(article, 'coverImage')} />
        <ArticleSection capabilities={Form.under(article, 'sections')} />
    </>
}

/** A section's image alone, which names the one entry of the group it holds that it calls. */
function SectionImage({ capabilities: section }: {
    capabilities: Form.BoundCapabilities<typeof articleSectionContract, 'cmsImage'>,
}) {
    return <CmsImage cmsImageId={1} capability={Form.under(section, 'cmsImage')} />
}

/** The article's images alone: its cover, and in its sections only theirs. */
function ArticleImages({ capabilities: article }: {
    capabilities: Form.BoundCapabilities<typeof articleContract, 'coverImage' | 'sections.cmsImage'>,
}) {
    return <>
        <CmsImage cmsImageId={1} capability={Form.under(article, 'coverImage')} />
        <SectionImage capabilities={Form.under(article, 'sections')} />
        {/* @ts-expect-error -- the sections' other entries are not named here, and ArticleSection calls them all */}
        <ArticleSection capabilities={Form.under(article, 'sections')} />
    </>
}

/** The article's images, which also reads through the article's update, which it does not name. */
function ArticleImagesReading({ capabilities: article }: {
    capabilities: Form.BoundCapabilities<typeof articleContract, 'coverImage' | 'sections.cmsImage'>,
}) {
    // @ts-expect-error -- the article's own update is not named here, so it is not called
    useAction(Form.under(article, 'update'))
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
const newsArticle = Form.bind(newsCapabilities.article, {
    implementationParams: { newsId: 1 },
    authorizerData: { ...articleData, coverImage: image, sections: sectionsData },
})
const cabinArticle = Form.bind(cabinArticleCapabilities.article, {
    authorizerData: { coverImage: { linkedImageCollection: null }, sections: { cmsImage: { linkedImageCollection: null } } },
})

const newsSections = Form.under(newsArticle, 'sections')

export const articles = <>
    <Article capabilities={newsArticle} />
    <Article capabilities={cabinArticle} />
    <ArticleSection capabilities={Form.under(newsArticle, 'sections')} />
    <CmsImage cmsImageId={1} capability={Form.under(newsArticle, 'coverImage')} />
    <CmsImage cmsImageId={1} capability={Form.under(Form.under(cabinArticle, 'sections'), 'cmsImage')} />
    <ArticleImages capabilities={newsArticle} />
    <ArticleImagesReading capabilities={newsArticle} />
    <ArticleImages capabilities={cabinArticle} />
    <SectionImage capabilities={Form.under(cabinArticle, 'sections')} />

    {/* @ts-expect-error -- the sections' capabilities where the article's are asked for */}
    <Article capabilities={Form.under(newsArticle, 'sections')} />
    {/* @ts-expect-error -- the article's where the sections' are asked for */}
    <ArticleSection capabilities={newsArticle} />
    {/* @ts-expect-error -- another entry's capability handed to the cms image: the article's update */}
    <CmsImage cmsImageId={1} capability={Form.under(newsArticle, 'update')} />
    {/* @ts-expect-error -- the section's update, of another sub-contract */}
    <CmsImage cmsImageId={1} capability={Form.under(newsSections, 'update')} />
    {/* @ts-expect-error -- an unbound one: the owner's capability as it is */}
    <CmsImage cmsImageId={1} capability={newsCapabilities.article.coverImage} />
    {/* @ts-expect-error -- the cabin's as it is, whose image rule needs data */}
    <Article capabilities={cabinArticleCapabilities.article} />
</>

export const refusedArticleBindings = [
    Form.bind(newsCapabilities.article, {
        implementationParams: { newsId: 1 },
        // @ts-expect-error -- the rule's data forgotten for one key, the cover image
        authorizerData: { ...articleData, sections: sectionsData },
    }),
    Form.bind(newsCapabilities.article, {
        implementationParams: { newsId: 1 },
        // @ts-expect-error -- the images' rules need the linked image's collection too
        authorizerData: { ...articleData, coverImage: entry, sections: sectionsData },
    }),
    Form.bind(cabinArticleCapabilities.article, {
        // @ts-expect-error -- the cabin's implementation takes no implementation params
        implementationParams: { newsId: 1 },
    }),
    // @ts-expect-error -- bound twice
    Form.bind(newsArticle, { implementationParams: { newsId: 2 } }),
]

// A capability that is no form, in the same bound object: a manual chat space's read of those who can be added. The
// owner's capabilities are bound whole, so the rule's data of every entry whose rule needs data is given, also of the
// reads that no form and no `useAction` here calls (read, readMembers, readRooms).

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
const manualSpace = Form.bind(manualChatSpaceCapabilities.chatSpace, {
    authorizerData: { ...usedBySpaceAdmin, read: ofAdmins, readMembers: ofAdmins, readRooms: ofAdmins },
})

export const refusedSpaceBindings = [
    // @ts-expect-error -- the reads no form calls need their rule's data too
    Form.bind(manualChatSpaceCapabilities.chatSpace, { authorizerData: usedBySpaceAdmin }),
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
    capabilities: Form.BoundCapabilities<typeof chatSpaceContract, CalledBySpaceAdmin>,
}) {
    useAction(Form.under(space, 'readAddableUsers'))
    // @ts-expect-error -- read is not named here, so it is not called
    useAction(Form.under(space, 'read'))
    return null
}

/** A component that also reads the space. */
function SpaceReader({ capabilities: space }: {
    capabilities: Form.BoundCapabilities<typeof chatSpaceContract, CalledBySpaceAdmin | 'read'>,
}) {
    useAction(Form.under(space, 'read'))
    return null
}

export const spaces = <>
    <SpaceAdmin capabilities={manualSpace} />
    {/* @ts-expect-error -- the manual space was given no action for read */}
    <SpaceReader capabilities={manualSpace} />
</>

export function SpaceReads() {
    const readable = useAction(Form.under(manualSpace, 'readAddableUsers'))
    void readable.run({ params: {
        spaceId: 1,
        paging: { page: { page: 0, pageSize: 10, cursor: null }, details: { groups: [], partOfName: '' } },
    } }).then(read => read.success && read.data.forEach(user => user.id))
    // @ts-expect-error -- its params are given to run
    void readable.run({})
    // @ts-expect-error -- the owner's capability as it is, with nothing bound, needs its owner's values beside it
    useAction(manualChatSpaceCapabilities.chatSpace.readAddableUsers)
    // @ts-expect-error -- and a bound one whose rule's data is still to bind is refused
    useAction(Form.under(Form.bind(manualChatSpaceCapabilities.chatSpace, {}), 'readAddableUsers'))
    // @ts-expect-error -- nor is it given its rule's data beside it, as a plain capability is
    useAction(manualChatSpaceCapabilities.chatSpace.readAddableUsers, { authorizerData: ofAdmins })
    return null
}

/** A plain capability through useAction, given its rule's data beside it. */
export function PlainRead() {
    const rename = useAction(capabilities.rename, { authorizerData: { allowed: true } })
    void rename.run({ params: { id: 1 }, data: { name: 'a' } })
    // @ts-expect-error -- the rule's data forgotten
    useAction(capabilities.rename, {})
    // @ts-expect-error -- a plain capability is given its owner's values beside it, also when it needs none
    useAction(capabilities.create)
    // @ts-expect-error -- and so is a real read of src
    useAction(applicationPeriodCapabilities.readNumberOfApplications)
    // @ts-expect-error -- a plain capability is not bound: it is given to useAction with its owner's values beside it
    const plainBound = Form.bind(capabilities.rename, { authorizerData: { allowed: true } })
    // @ts-expect-error -- so useAction refuses what Form.bind gave
    useAction(plainBound)
    return null
}
