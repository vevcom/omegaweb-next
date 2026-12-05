import { implementCmsParagraphSubmitter, ParagraphEditor } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { cmsParagraphOperations } from '@/services/cms/paragraphs/operations'
import { cmsParagraphSchemas } from '@/services/cms/paragraphs/schemas'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import useCapability from '@/hooks/useCapability'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const paragraphId = cmsParagraphSchemas.params.updateContent
const markdown = cmsParagraphSchemas.data.updateContent
const permitted = Require.permission('USERS_ADMIN')
const ownedByUser = Require.userId().permission('USERS_ADMIN')

// Another sub-contract, whose first entry takes what the paragraph's update takes.
const otherContract = defineSubContract('other', {
    updateContent: { params: paragraphId, data: markdown },
    updateById: { params: z.object({ id: z.number() }), data: markdown },
    updateWithoutData: { params: paragraphId },
})

// A sub-contract whose entries are the very same as the paragraph's.
const lookalikeContract = defineSubContract('lookalikeParagraph', {
    updateContent: { params: paragraphId, data: markdown },
})

const otherOperations = {
    updateContent: defineSubOperation(otherContract.updateContent, { operation: ({ data }) => data.markdown }),
    updateById: defineSubOperation(otherContract.updateById, { operation: ({ data }) => data.markdown }),
    updateWithoutData: defineSubOperation(otherContract.updateWithoutData, { operation: () => '' }),
}

const lookalikeOperations = {
    updateContent: defineSubOperation(lookalikeContract.updateContent, { operation: ({ data }) => data.markdown }),
}

const ownerContract = defineContract('owner', {
    updateParagraph: cmsParagraphContract.updateContent.implement({ authorizer: permitted }),
    updateBio: cmsParagraphContract.updateContent.implement({
        implementationParams: z.object({ userId: z.number() }),
        authorizer: ownedByUser,
    }),
    updateOther: otherContract.updateContent.implement({ authorizer: permitted }),
    updateLookalike: lookalikeContract.updateContent.implement({ authorizer: permitted }),
    updateById: otherContract.updateById.implement({ authorizer: permitted }),
    updateWithoutData: otherContract.updateWithoutData.implement({ authorizer: permitted }),
    removeBio: otherContract.updateWithoutData.implement({
        implementationParams: z.object({ userId: z.number() }),
        authorizer: permitted,
    }),
    updatePlain: { params: paragraphId, data: markdown, authorizer: permitted },
})

const ownerCapabilities = defineCapabilities(ownerContract, {
    updateParagraph: makeAction(cmsParagraphOperations.updateContent.implement(ownerContract.updateParagraph, {
        ownershipCheck: () => true,
    })),
    updateBio: makeAction(cmsParagraphOperations.updateContent.implement(ownerContract.updateBio, {
        authorizerData: ({ implementationParams }) => ({ userId: implementationParams.userId }),
        ownershipCheck: () => true,
    })),
    updateOther: makeAction(otherOperations.updateContent.implement(ownerContract.updateOther, {
        ownershipCheck: () => true,
    })),
    updateLookalike: makeAction(lookalikeOperations.updateContent.implement(ownerContract.updateLookalike, {
        ownershipCheck: () => true,
    })),
    updateById: makeAction(otherOperations.updateById.implement(ownerContract.updateById, {
        ownershipCheck: () => true,
    })),
    updateWithoutData: makeAction(otherOperations.updateWithoutData.implement(ownerContract.updateWithoutData, {
        ownershipCheck: () => true,
    })),
    removeBio: makeAction(otherOperations.updateWithoutData.implement(ownerContract.removeBio, {
        ownershipCheck: () => true,
    })),
    updatePlain: makeAction(defineOperation(ownerContract.updatePlain, { operation: ({ data }) => data.markdown })),
})

const paragraph = { id: 1, contentMd: '', contentHtml: '<p>Hei</p>' }

// Each owner implements the paragraph's submitter, and binds it with its implementation params and its rule's data
// and nothing else. The paragraph's own form is the sub-service's, which the editor mounts.

export const paragraphParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateParagraph)
export const bioParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateBio)

const boundParagraph = Form.boundSubmitters(paragraphParagraphSubmitter, {})
const boundBio = Form.boundSubmitters(bioParagraphSubmitter, {
    implementationParams: { userId: 1 },
    authorizerData: { userId: 1 },
})

export const takenByImplementations = <>
    <ParagraphEditor submitter={boundParagraph} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <ParagraphEditor submitter={boundBio} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <Form.Allowed submitter={boundBio}>Hei</Form.Allowed>
</>

// The editor stands outside edit mode with `standing`, and then has no read paragraph to show in its place.

export const takenByStandingEditor = <ParagraphEditor submitter={boundBio} cmsParagraph={paragraph} standing />

export const refusedByEditor = <>
    {/* @ts-expect-error A standing editor is never shown in place of the read paragraph. */}
    <ParagraphEditor submitter={boundBio} cmsParagraph={paragraph} standing>Hei</ParagraphEditor>
    {/* @ts-expect-error An editor in edit mode shows the read paragraph outside it. */}
    <ParagraphEditor submitter={boundBio} cmsParagraph={paragraph} />
    {/* @ts-expect-error An editor has the owner's submitter of the paragraph. */}
    <ParagraphEditor cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error Bound, since the editor gives the owner's values nowhere. */}
    <ParagraphEditor submitter={bioParagraphSubmitter} cmsParagraph={paragraph}>Hei</ParagraphEditor>
</>

// @ts-expect-error An implementation of another sub-contract's entry, though its schemas are the same.
export const otherParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateOther)
// @ts-expect-error An implementation of another sub-contract whose entries are the very same.
export const lookalikeParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateLookalike)
// @ts-expect-error A plain entry, though its schemas are the same.
export const plainParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updatePlain)
// @ts-expect-error An implementation of another entry, whose params are not a paragraph's id.
export const byIdParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateById)
// @ts-expect-error An implementation of another entry, which takes no data.
export const withoutDataParagraphSubmitter = implementCmsParagraphSubmitter(ownerCapabilities.updateWithoutData)

export const refusedByImplementations = [
    // @ts-expect-error The owner's implementation params cannot be left out.
    Form.boundSubmitters(bioParagraphSubmitter, { authorizerData: { userId: 1 } }),
    // @ts-expect-error The owner's implementation params are its own: a user id is a number.
    Form.boundSubmitters(bioParagraphSubmitter, { implementationParams: { userId: '1' }, authorizerData: { userId: 1 } }),
    // @ts-expect-error The owner's implementation params are its own, and not another's.
    Form.boundSubmitters(bioParagraphSubmitter, { implementationParams: { id: 1 }, authorizerData: { userId: 1 } }),
    // @ts-expect-error An owner without implementation params is given none.
    Form.boundSubmitters(paragraphParagraphSubmitter, { implementationParams: { userId: 1 } }),
    // @ts-expect-error The owner's rule needs a user id.
    Form.boundSubmitters(bioParagraphSubmitter, { implementationParams: { userId: 1 } }),
    // @ts-expect-error An owner whose rule needs no data is given none.
    Form.boundSubmitters(paragraphParagraphSubmitter, { authorizerData: { userId: 1 } }),
]

// The paragraph's form, mounted with the owner's submitter bound, as the editor mounts it, is typed from the
// sub-contract's entry alone.

export const takenByForm = (
    <Form.Form
        submitter={boundBio}
        params={{ paragraphId: 1 }}
        props={{ defaultHtml: '' }}
        defaultValues={{ markdown: '' }}
        autosave
        refreshOnSuccess
    />
)

const own = { defaultHtml: '' }

export const refusedByForm = <>
    {/* @ts-expect-error The params are the sub-entry's. */}
    <Form.Form submitter={boundBio} params={{ id: 1 }} props={{ defaultHtml: '' }} />
    {/* @ts-expect-error The params cannot be left out. */}
    <Form.Form submitter={boundBio} props={{ defaultHtml: '' }} />
    {/* @ts-expect-error The html the editor starts from cannot be left out. */}
    <Form.Form submitter={boundBio} params={{ paragraphId: 1 }} />
    {/* @ts-expect-error A default value the sub-entry's data does not have. */}
    <Form.Form submitter={boundBio} params={{ paragraphId: 1 }} props={{ defaultHtml: '' }} defaultValues={{ html: '' }} />
    {/* @ts-expect-error The implementation params are bound with the owner's submitter. */}
    <Form.Form submitter={boundBio} params={{ paragraphId: 1 }} props={own} implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The rule's data is bound with the owner's submitter. */}
    <Form.Form submitter={boundBio} params={{ paragraphId: 1 }} props={own} authorizerData={{ userId: 1 }} />
</>

// A plain submitter of an owner's implementation takes its implementation params beside its params.

export const BioSubmitter = Form.NewSubmitter({ capability: ownerCapabilities.updateBio }, ({ Field }) => (
    <Field kind="richText" name="markdown" label="Innhold" />
))
export const ParagraphSubmitter = Form.NewSubmitter({ capability: ownerCapabilities.updateParagraph })
export const RemoveBioSubmitter = Form.NewSubmitter({ capability: ownerCapabilities.removeBio })

export const takenBySubmitters = <>
    <Form.Form
        submitter={BioSubmitter}
        implementationParams={{ userId: 1 }}
        params={{ paragraphId: 1 }}
        authorizerData={{ userId: 1 }}
        autosave
    />
    <Form.Form submitter={ParagraphSubmitter} params={{ paragraphId: 1 }} />
    <Form.Form submitter={RemoveBioSubmitter} implementationParams={{ userId: 1 }} params={{ paragraphId: 1 }} />
</>

const paragraph1 = { paragraphId: 1 }
const user1 = { userId: 1 }

export const refusedBySubmitters = <>
    {/* @ts-expect-error The implementation params cannot be left out. */}
    <Form.Form submitter={BioSubmitter} params={{ paragraphId: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The implementation params are the capability's. */}
    <Form.Form submitter={BioSubmitter} implementationParams={{ userId: '1' }} params={paragraph1} authorizerData={user1} />
    {/* @ts-expect-error A capability without implementation params is given none. */}
    <Form.Form submitter={ParagraphSubmitter} implementationParams={{ userId: 1 }} params={{ paragraphId: 1 }} />
    {/* @ts-expect-error The implementation params of a capability that takes no data cannot be left out. */}
    <Form.Form submitter={RemoveBioSubmitter} params={{ paragraphId: 1 }} />
</>

export function RemoveBioButton() {
    const removeBio = useCapability(ownerCapabilities.removeBio, {
        implementationParams: { userId: 1 },
        params: { paragraphId: 1 },
    })
    return removeBio.data === undefined ? <button onClick={() => void removeBio.action()}>Fjern</button> : null
}
