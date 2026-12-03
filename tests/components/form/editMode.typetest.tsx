import {
    NoteAllowed,
    NoteEditable,
    NoteSubSubmitter,
    OwnerNoteSubmitter,
    OwnNoteAllowed,
    OwnNoteEditable,
    OwnNoteSubmitter,
} from './subSubmitterFixtures'
import { Form } from '@/components/Form/Declared/Form'

// A submitter and a sub-submitter take `editMode`, inline or "overlay", and `fallback`. The owner's submitter a
// sub-submitter is bound by renders no form, so it takes neither: the sub-submitter under it does. `Allowed` is
// decided as `Editable` is, and takes no edit mode. The owner's submitter's own `Allowed` is given what it is given.

// The gates Form.anyAllowed joins are each given the same props, so it refuses gates of other props.
const OwnNoteAllowedTwice = Form.anyAllowed(OwnNoteAllowed, OwnNoteAllowed)
// @ts-expect-error The owner's submitter's takes the implementation params, which the other's does not.
Form.anyAllowed(OwnNoteAllowed, OwnerNoteSubmitter.Allowed)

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
    <OwnerNoteSubmitter.Allowed implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }}>
        Innhold
    </OwnerNoteSubmitter.Allowed>
    <OwnNoteAllowedTwice authorizerData={{ allowed: true }} fallback={<p>Notatet</p>}>Innhold</OwnNoteAllowedTwice>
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
    {/* @ts-expect-error The owner's submitter's is given what the owner's submitter is given. */}
    <OwnerNoteSubmitter.Allowed authorizerData={{ allowed: true }}>Innhold</OwnerNoteSubmitter.Allowed>
    {/* @ts-expect-error Nor is it given edit mode. */}
    <OwnerNoteSubmitter.Allowed implementationParams={{ ownerId: 1 }} authorizerData={{ allowed: true }} overlay>
        Innhold
    </OwnerNoteSubmitter.Allowed>
</>
