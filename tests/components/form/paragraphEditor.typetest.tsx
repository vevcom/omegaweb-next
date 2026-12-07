import { ParagraphEditor, UpdateParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { Form } from '@/components/Form/Declared/BoundForm'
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

// The editor takes an owner's capability of the paragraph's update, bound with its implementation params and its
// rule's data and nothing else, or as it is when it has nothing to bind. The paragraph's own form is the
// sub-service's, which the editor implements with it.

const boundBio = Form.bind(ownerCapabilities.updateBio, {
    implementationParams: { userId: 1 },
    authorizerData: { userId: 1 },
})

export const takenByEditor = <>
    <ParagraphEditor capability={ownerCapabilities.updateParagraph} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <Form.Allowed submitter={Form.implement(UpdateParagraphSubSubmitter, boundBio)}>Hei</Form.Allowed>
</>

// The editor stands outside edit mode with `standing`, and then has no read paragraph to show in its place.

export const takenByStandingEditor = <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} standing />

const bioWithoutImplementationParams = Form.bind(ownerCapabilities.updateBio, { authorizerData: { userId: 1 } })
const bioWithoutRuleData = Form.bind(ownerCapabilities.updateBio, { implementationParams: { userId: 1 } })

export const refusedByEditor = <>
    {/* @ts-expect-error A standing editor is never shown in place of the read paragraph. */}
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} standing>Hei</ParagraphEditor>
    {/* @ts-expect-error An editor in edit mode shows the read paragraph outside it. */}
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} />
    {/* @ts-expect-error An editor has the owner's capability of the paragraph. */}
    <ParagraphEditor cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error Bound, since the editor gives the owner's values nowhere. */}
    <ParagraphEditor capability={ownerCapabilities.updateBio} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <ParagraphEditor capability={bioWithoutImplementationParams} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error The owner's rule needs a user id. */}
    <ParagraphEditor capability={bioWithoutRuleData} cmsParagraph={paragraph}>Hei</ParagraphEditor>
</>

export const refusedByCapabilities = <>
    {/* @ts-expect-error An implementation of another sub-contract's entry, though its schemas are the same. */}
    <ParagraphEditor capability={ownerCapabilities.updateOther} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error An implementation of another sub-contract whose entries are the very same. */}
    <ParagraphEditor capability={ownerCapabilities.updateLookalike} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error A plain entry, though its schemas are the same. */}
    <ParagraphEditor capability={ownerCapabilities.updatePlain} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error An implementation of another entry, whose params are not a paragraph's id. */}
    <ParagraphEditor capability={ownerCapabilities.updateById} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error An implementation of another entry, which takes no data. */}
    <ParagraphEditor capability={ownerCapabilities.updateWithoutData} cmsParagraph={paragraph}>Hei</ParagraphEditor>
</>

export const refusedByBindings = [
    // @ts-expect-error The owner's implementation params are its own: a user id is a number.
    Form.bind(ownerCapabilities.updateBio, { implementationParams: { userId: '1' }, authorizerData: { userId: 1 } }),
    // @ts-expect-error The owner's implementation params are its own, and not another's.
    Form.bind(ownerCapabilities.updateBio, { implementationParams: { id: 1 }, authorizerData: { userId: 1 } }),
    // @ts-expect-error An owner without implementation params is given none.
    Form.bind(ownerCapabilities.updateParagraph, { implementationParams: { userId: 1 } }),
    // @ts-expect-error An owner whose rule needs no data is given none.
    Form.bind(ownerCapabilities.updateParagraph, { authorizerData: { userId: 1 } }),
]

// The paragraph's form, implemented with the owner's capability bound, as the editor mounts it, is typed from the
// sub-contract's entry alone.

const bioForm = Form.implement(UpdateParagraphSubSubmitter, boundBio)

export const takenByForm = (
    <Form.Form
        submitter={Form.bind(bioForm, { params: { paragraphId: 1 } })}
        props={{ defaultHtml: '' }}
        defaultValues={{ markdown: '' }}
        autosave
        refreshOnSuccess
    />
)

const own = { defaultHtml: '' }
const bioFormBound = Form.bind(bioForm, { params: { paragraphId: 1 } })

export const refusedByForm = <>
    {/* @ts-expect-error The params cannot be left out. */}
    <Form.Form submitter={bioForm} props={{ defaultHtml: '' }} />
    {/* @ts-expect-error The html the editor starts from cannot be left out. */}
    <Form.Form submitter={bioFormBound} />
    {/* @ts-expect-error A default value the sub-entry's data does not have. */}
    <Form.Form submitter={bioFormBound} props={{ defaultHtml: '' }} defaultValues={{ html: '' }} />
    {/* @ts-expect-error The implementation params are bound with the owner's capability. */}
    <Form.Form submitter={bioFormBound} props={own} implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The rule's data is bound with the owner's capability. */}
    <Form.Form submitter={bioFormBound} props={own} authorizerData={{ userId: 1 }} />
</>

// @ts-expect-error The params are the sub-entry's.
export const refusedParams = Form.bind(bioForm, { params: { id: 1 } })

// A plain submitter of an owner's implementation is bound with its implementation params beside its params.

export const BioSubmitter = Form.Submitter({ capability: ownerCapabilities.updateBio }, ({ Field }) => (
    <Field kind="richText" name="markdown" label="Innhold" />
))
export const ParagraphSubmitter = Form.Submitter({ capability: ownerCapabilities.updateParagraph })
export const RemoveBioSubmitter = Form.Submitter({ capability: ownerCapabilities.removeBio })

const paragraph1 = { paragraphId: 1 }
const user1 = { userId: 1 }

export const takenBySubmitters = <>
    <Form.Form
        submitter={Form.bind(BioSubmitter, {
            params: { paragraphId: 1 },
            implementationParams: { userId: 1 },
            authorizerData: { userId: 1 },
        })}
        autosave
    />
    <Form.Form submitter={Form.bind(ParagraphSubmitter, { params: { paragraphId: 1 } })} />
    <Form.Form submitter={Form.bind(RemoveBioSubmitter, { params: paragraph1, implementationParams: user1 })} />
</>

export const refusedBySubmitters = <>
    {/* @ts-expect-error The implementation params cannot be left out. */}
    <Form.Form submitter={Form.bind(BioSubmitter, { params: paragraph1, authorizerData: user1 })} />
    {/* @ts-expect-error The implementation params of a capability that takes no data cannot be left out. */}
    <Form.Form submitter={Form.bind(RemoveBioSubmitter, { params: paragraph1 })} />
</>

export const refusedBySubmitterBindings = [
    // @ts-expect-error The implementation params are the capability's.
    Form.bind(BioSubmitter, { implementationParams: { userId: '1' }, params: paragraph1, authorizerData: user1 }),
    // @ts-expect-error A capability without implementation params is given none.
    Form.bind(ParagraphSubmitter, { implementationParams: { userId: 1 }, params: paragraph1 }),
]

export function RemoveBioButton() {
    const removeBio = useCapability(ownerCapabilities.removeBio, {
        implementationParams: { userId: 1 },
        params: { paragraphId: 1 },
    })
    return removeBio.data === undefined ? <button onClick={() => void removeBio.action()}>Fjern</button> : null
}
