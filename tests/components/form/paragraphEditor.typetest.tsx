import {
    ParagraphEditor,
    ParagraphField,
    ParagraphSubSubmitter,
} from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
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

// Each owner makes its submitter from the paragraph's sub-submitter, which takes its implementation params and its
// rule's data and nothing else. The paragraph's own form is the sub-service's, inside it.

export const ParagraphParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateParagraph)
export const BioParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateBio)

export const takenByImplementations = <>
    <ParagraphParagraphSubmitter>
        <ParagraphEditor cmsParagraph={paragraph}>Hei</ParagraphEditor>
    </ParagraphParagraphSubmitter>
    <BioParagraphSubmitter implementationParams={{ userId: 1 }} authorizerData={{ userId: 1 }}>
        <ParagraphEditor cmsParagraph={paragraph}>Hei</ParagraphEditor>
    </BioParagraphSubmitter>
</>

// The editor stands outside edit mode with `standing`, and then has no read paragraph to show in its place.

export const takenByStandingEditor = (
    <BioParagraphSubmitter implementationParams={{ userId: 1 }} authorizerData={{ userId: 1 }}>
        <ParagraphEditor cmsParagraph={paragraph} standing />
    </BioParagraphSubmitter>
)

export const refusedByEditor = <>
    {/* @ts-expect-error A standing editor is never shown in place of the read paragraph. */}
    <ParagraphEditor cmsParagraph={paragraph} standing>Hei</ParagraphEditor>
    {/* @ts-expect-error An editor in edit mode shows the read paragraph outside it. */}
    <ParagraphEditor cmsParagraph={paragraph} />
</>

// @ts-expect-error An implementation of another sub-contract's entry, though its schemas are the same.
export const OtherParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateOther)
// @ts-expect-error An implementation of another sub-contract whose entries are the very same.
export const LookalikeParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateLookalike)
// @ts-expect-error A plain entry, though its schemas are the same.
export const PlainParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updatePlain)
// @ts-expect-error An implementation of another entry, whose params are not a paragraph's id.
export const ByIdParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateById)
// @ts-expect-error An implementation of another entry, which takes no data.
export const WithoutDataParagraphSubmitter = ParagraphSubSubmitter.implement(ownerCapabilities.updateWithoutData)

export const refusedByImplementations = <>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <BioParagraphSubmitter authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The owner's implementation params are its own: a user id is a number. */}
    <BioParagraphSubmitter implementationParams={{ userId: '1' }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The owner's implementation params are its own, and not another's. */}
    <BioParagraphSubmitter implementationParams={{ id: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error An owner without implementation params is given none. */}
    <ParagraphParagraphSubmitter implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The owner's rule needs a user id. */}
    <BioParagraphSubmitter implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error An owner whose rule needs no data is given none. */}
    <ParagraphParagraphSubmitter authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The sub-contract's params are the sub-service's, given to its sub-submitter. */}
    <ParagraphParagraphSubmitter params={{ paragraphId: 1 }} />
</>

// The sub-submitter is the sub-service's form, typed from the sub-contract's entry alone.

export const takenBySubSubmitter = (
    <ParagraphSubSubmitter params={{ paragraphId: 1 }} defaultValues={{ markdown: '' }} autosave refreshOnSuccess>
        <ParagraphField kind="richText" name="markdown" label="Innhold" />
    </ParagraphSubSubmitter>
)

export const refusedBySubSubmitter = <>
    {/* @ts-expect-error A name the sub-entry's data does not have. */}
    <ParagraphField kind="richText" name="html" label="Innhold" />
    {/* @ts-expect-error The params are the sub-entry's. */}
    <ParagraphSubSubmitter params={{ id: 1 }} />
    {/* @ts-expect-error The params cannot be left out. */}
    <ParagraphSubSubmitter />
    {/* @ts-expect-error A default value the sub-entry's data does not have. */}
    <ParagraphSubSubmitter params={{ paragraphId: 1 }} defaultValues={{ html: '' }} />
    {/* @ts-expect-error The implementation params are the owner's, given to its submitter. */}
    <ParagraphSubSubmitter params={{ paragraphId: 1 }} implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The rule's data is the owner's, given to its submitter. */}
    <ParagraphSubSubmitter params={{ paragraphId: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error A capability is the owner's, given to the sub-submitter's implement. */}
    <ParagraphSubSubmitter params={{ paragraphId: 1 }} capability={ownerCapabilities.updateParagraph} />
</>

// The submitter of an owner's implementation takes its implementation params beside its params.

export const { Submitter: BioSubmitter, Field: BioField } = Form.Submitter({ capability: ownerCapabilities.updateBio })
export const { Submitter: ParagraphSubmitter } = Form.Submitter({ capability: ownerCapabilities.updateParagraph })
export const { Submitter: RemoveBioSubmitter } = Form.Submitter({ capability: ownerCapabilities.removeBio })

export const takenBySubmitters = <>
    <BioSubmitter implementationParams={{ userId: 1 }} params={{ paragraphId: 1 }} authorizerData={{ userId: 1 }} autosave>
        <BioField kind="richText" name="markdown" label="Innhold" />
    </BioSubmitter>
    <ParagraphSubmitter params={{ paragraphId: 1 }} />
    <RemoveBioSubmitter implementationParams={{ userId: 1 }} params={{ paragraphId: 1 }} />
</>

export const refusedBySubmitters = <>
    {/* @ts-expect-error The implementation params cannot be left out. */}
    <BioSubmitter params={{ paragraphId: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The implementation params are the capability's. */}
    <BioSubmitter implementationParams={{ userId: '1' }} params={{ paragraphId: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error A capability without implementation params is given none. */}
    <ParagraphSubmitter implementationParams={{ userId: 1 }} params={{ paragraphId: 1 }} />
    {/* @ts-expect-error The implementation params of a capability that takes no data cannot be left out. */}
    <RemoveBioSubmitter params={{ paragraphId: 1 }} />
</>

export function RemoveBioButton() {
    const removeBio = useCapability(ownerCapabilities.removeBio, {
        implementationParams: { userId: 1 },
        params: { paragraphId: 1 },
    })
    return removeBio.data === undefined ? <button onClick={() => void removeBio.action()}>Fjern</button> : null
}
