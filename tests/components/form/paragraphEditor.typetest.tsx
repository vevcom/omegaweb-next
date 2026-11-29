import { implementParagraphEditor } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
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
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'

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

const ownerContract = defineContract({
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

// The paragraph editor, bound once per owner. Each owner gives its own implementation params.

export const ParagraphEditor = implementParagraphEditor({ capability: ownerCapabilities.updateParagraph })
export const BioEditor = implementParagraphEditor({ capability: ownerCapabilities.updateBio })

export const takenByEditors = <>
    <ParagraphEditor cmsParagraph={paragraph} />
    <BioEditor cmsParagraph={paragraph} implementationParams={{ userId: 1 }} authorizerData={{ userId: 1 }} />
</>

// @ts-expect-error An implementation of another sub-contract's entry, though its schemas are the same.
export const OtherEditor = implementParagraphEditor({ capability: ownerCapabilities.updateOther })
// @ts-expect-error An implementation of another sub-contract whose entries are the very same.
export const LookalikeEditor = implementParagraphEditor({ capability: ownerCapabilities.updateLookalike })
// @ts-expect-error A plain entry, though its schemas are the same.
export const PlainEditor = implementParagraphEditor({ capability: ownerCapabilities.updatePlain })
// @ts-expect-error An implementation of another entry, whose params are not a paragraph's id.
export const EditorById = implementParagraphEditor({ capability: ownerCapabilities.updateById })
// @ts-expect-error An implementation of another entry, which takes no data.
export const EditorWithoutData = implementParagraphEditor({ capability: ownerCapabilities.updateWithoutData })

export const refusedByEditors = <>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <BioEditor cmsParagraph={paragraph} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The owner's implementation params are its own: a user id is a number. */}
    <BioEditor cmsParagraph={paragraph} implementationParams={{ userId: '1' }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error The owner's implementation params are its own, and not another's. */}
    <BioEditor cmsParagraph={paragraph} implementationParams={{ id: 1 }} authorizerData={{ userId: 1 }} />
    {/* @ts-expect-error An owner without implementation params is given none. */}
    <ParagraphEditor cmsParagraph={paragraph} implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The owner's rule needs a user id. */}
    <BioEditor cmsParagraph={paragraph} implementationParams={{ userId: 1 }} />
</>

// A factory written against the implemented entry gets its params and data from the sub-entry.

export function implementGenericParagraphForm<EntryRule extends Rule, ImplementationParams = never>({ capability }: {
    capability: ImplementedCapability<typeof cmsParagraphContract.updateContent, EntryRule, ImplementationParams>,
}) {
    // eslint-disable-next-line no-restricted-syntax -- A factory binds it inside, as implementParagraphEditor does.
    const [Submitter, Field] = Form.Submitter({ capability })
    return { Submitter, Field }
}

const { Field: GenericField } = implementGenericParagraphForm({ capability: ownerCapabilities.updateParagraph })

export const takenByGenericFactory = <GenericField kind="richText" name="markdown" label="Innhold" />
// @ts-expect-error A name the sub-entry's data does not have.
export const htmlRefusedByGenericFactory = <GenericField kind="richText" name="html" label="Innhold" />

// The submitter of an owner's implementation takes its implementation params beside its params.

export const [BioSubmitter, BioField] = Form.Submitter({ capability: ownerCapabilities.updateBio })
export const [ParagraphSubmitter] = Form.Submitter({ capability: ownerCapabilities.updateParagraph })
export const [RemoveBioSubmitter] = Form.Submitter({ capability: ownerCapabilities.removeBio })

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
