import {
    NoteAllowed,
    NoteEditable,
    NoteSubSubmitter,
    OwnerNoteSubmitter,
    OwnNoteAllowed,
    OwnNoteEditable,
    OwnNoteSubmitter,
} from './subSubmitterFixtures'

// A submitter and a sub-submitter take `editMode`, inline or "overlay", and `fallback`. The owner's submitter a
// sub-submitter is bound by renders no form, so it takes neither: the sub-submitter under it does. `Allowed` is
// decided as `Editable` is, and takes no edit mode.

export const takenBySubmitters = <>
    <OwnNoteSubmitter
        params={{ noteId: 1 }}
        implementationParams={{ ownerId: 1 }}
        authorizerData={{ allowed: true }}
        editMode
        fallback={<p>Notatet</p>}
    />
    <OwnNoteSubmitter
        params={{ noteId: 1 }}
        implementationParams={{ ownerId: 1 }}
        authorizerData={{ allowed: true }}
        editMode="overlay"
    />
    <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }}>
        <NoteSubSubmitter params={{ noteId: 1 }} editMode fallback={<p>Notatet</p>} />
        <NoteSubSubmitter params={{ noteId: 1 }} editMode="overlay" />
        <NoteEditable overlay fallback={<p>Notatet</p>}>Innhold</NoteEditable>
        <NoteAllowed fallback={<p>Notatet</p>}>Innhold</NoteAllowed>
    </OwnerNoteSubmitter>
    <OwnNoteEditable authorizerData={{ allowed: true }} fallback={<p>Notatet</p>}>Innhold</OwnNoteEditable>
    <OwnNoteAllowed authorizerData={{ allowed: true }} fallback={<p>Notatet</p>}>Innhold</OwnNoteAllowed>
</>

export const refused = <>
    <OwnNoteSubmitter
        params={{ noteId: 1 }}
        implementationParams={{ ownerId: 1 }}
        authorizerData={{ allowed: true }}
        // @ts-expect-error Edit mode is on or "overlay", not a word of its own.
        editMode="inline"
    />
    {/* @ts-expect-error The owner's submitter renders no form. */}
    <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }} editMode />
    {/* @ts-expect-error Nor does it render a fallback. */}
    <OwnerNoteSubmitter implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }} fallback="Nei" />
    {/* @ts-expect-error An Editable decides the rule, so it needs the rule's data. */}
    <OwnNoteEditable>Innhold</OwnNoteEditable>
    {/* @ts-expect-error Only the rule is decided, so it takes no params. */}
    <OwnNoteEditable authorizerData={{ allowed: true }} params={{ noteId: 1 }}>Innhold</OwnNoteEditable>
    {/* @ts-expect-error A sub-submitter's is decided by the owner's submitter, which takes the rule's data. */}
    <NoteEditable authorizerData={{ allowed: true }}>Innhold</NoteEditable>
    {/* @ts-expect-error An Allowed decides the rule, so it needs the rule's data. */}
    <OwnNoteAllowed>Innhold</OwnNoteAllowed>
    {/* @ts-expect-error Only the rule is decided, so it takes no params. */}
    <OwnNoteAllowed authorizerData={{ allowed: true }} params={{ noteId: 1 }}>Innhold</OwnNoteAllowed>
    {/* @ts-expect-error It has no edit mode. */}
    <OwnNoteAllowed authorizerData={{ allowed: true }} overlay>Innhold</OwnNoteAllowed>
    {/* @ts-expect-error A sub-submitter's is decided by the owner's submitter. */}
    <NoteAllowed authorizerData={{ allowed: true }}>Innhold</NoteAllowed>
</>
