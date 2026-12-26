import { ParagraphEditor, UpdateParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { Require } from '@/auth/authorizer/Require'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { cmsParagraphOperations } from '@/services/cms/paragraphs/operations'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import useAction from '@/hooks/capabilities/useAction'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const paragraphId = cmsParagraphContract.updateContent.params
const markdown = cmsParagraphContract.updateContent.data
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
    updateContent: defineSubOperation(otherContract.updateContent, { read: false, operation: ({ data }) => data.markdown }),
    updateById: defineSubOperation(otherContract.updateById, { read: false, operation: ({ data }) => data.markdown }),
    updateWithoutData: defineSubOperation(otherContract.updateWithoutData, { read: true, operation: () => '' }),
}

const lookalikeOperations = {
    updateContent: defineSubOperation(lookalikeContract.updateContent, {
        read: false,
        operation: ({ data }) => data.markdown,
    }),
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
    updatePlain: makeAction(defineOperation(ownerContract.updatePlain, {
        read: false,
        operation: ({ data }) => data.markdown,
    })),
})
const ownerClientCapabilities = ClientCapabilities.from(ownerCapabilities)

const paragraph = { id: 1, contentMd: '', contentHtml: '<p>Hei</p>' }

// The editor takes an owner's capability of the paragraph's update, bound with its implementation params and its
// authorizer data and nothing else, or with nothing bound when it has nothing to bind. The paragraph's own form is the
// sub-service's, which the editor gives it.

const boundBio = ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateBio'), {
    implementationParams: { userId: 1 },
    authorizerData: { userId: 1 },
})

export const takenByEditor = <>
    <ParagraphEditor
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateParagraph')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <Form.Allowed submitter={Submitter.setCapability(UpdateParagraphSubmitter, boundBio)}>Hei</Form.Allowed>
</>

// The editor stands outside edit mode with `standing`, and then has no read paragraph to show in its place.

export const takenByStandingEditor = <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} standing />

const bioWithoutImplementationParams = ClientCapabilities.bind(
    ClientCapabilities.under(ownerClientCapabilities, 'updateBio'),
    { authorizerData: { userId: 1 } },
)
const bioWithoutAuthorizerData = ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateBio'), {
    implementationParams: { userId: 1 },
})

export const refusedByEditor = <>
    {/* @ts-expect-error A standing editor is never shown in place of the read paragraph. */}
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} standing>Hei</ParagraphEditor>
    {/* @ts-expect-error An editor in edit mode shows the read paragraph outside it. */}
    <ParagraphEditor capability={boundBio} cmsParagraph={paragraph} />
    {/* @ts-expect-error An editor has the owner's capability of the paragraph. */}
    <ParagraphEditor cmsParagraph={paragraph}>Hei</ParagraphEditor>
    <ParagraphEditor
        // @ts-expect-error Bound, since the editor gives the owner's values nowhere.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateBio')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    {/* @ts-expect-error The capability as the service gives it, which ClientCapabilities.from did not make. */}
    <ParagraphEditor capability={ownerCapabilities.updateParagraph} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error The owner's implementation params cannot be left out. */}
    <ParagraphEditor capability={bioWithoutImplementationParams} cmsParagraph={paragraph}>Hei</ParagraphEditor>
    {/* @ts-expect-error The owner's authorizer needs a user id. */}
    <ParagraphEditor capability={bioWithoutAuthorizerData} cmsParagraph={paragraph}>Hei</ParagraphEditor>
</>

export const refusedByCapabilities = <>
    <ParagraphEditor
        // @ts-expect-error An implementation of another sub-contract's entry, though its schemas are the same.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateOther')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    <ParagraphEditor
        // @ts-expect-error An implementation of another sub-contract whose entries are the very same.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateLookalike')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    <ParagraphEditor
        // @ts-expect-error A plain entry, though its schemas are the same.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updatePlain')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    <ParagraphEditor
        // @ts-expect-error An implementation of another entry, whose params are not a paragraph's id.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateById')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
    <ParagraphEditor
        // @ts-expect-error An implementation of another entry, which takes no data.
        capability={ClientCapabilities.under(ownerClientCapabilities, 'updateWithoutData')}
        cmsParagraph={paragraph}
    >Hei</ParagraphEditor>
</>

export const refusedByBindings = [
    ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateBio'), {
        // @ts-expect-error The owner's implementation params are its own: a user id is a number.
        implementationParams: { userId: '1' },
        authorizerData: { userId: 1 },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateBio'), {
        // @ts-expect-error The owner's implementation params are its own, and not another's.
        implementationParams: { id: 1 },
        authorizerData: { userId: 1 },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateParagraph'), {
        // @ts-expect-error An owner without implementation params is given none.
        implementationParams: { userId: 1 },
    }),
    ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'updateParagraph'), {
        // @ts-expect-error An owner whose authorizer needs no data is given none.
        authorizerData: { userId: 1 },
    }),
]

// The paragraph's form, implemented with the owner's capability bound, as the editor mounts it, is typed from the
// sub-contract's entry alone.

const bioForm = Submitter.setCapability(UpdateParagraphSubmitter, boundBio)

export const takenByForm = (
    <Form.Form
        submitter={Submitter.bind(bioForm, { params: { paragraphId: 1 } })}
        props={{ defaultHtml: '' }}
        defaultValues={{ markdown: '' }}
        autosave
        refreshOnSuccess
    />
)

const own = { defaultHtml: '' }
const bioFormBound = Submitter.bind(bioForm, { params: { paragraphId: 1 } })

export const refusedByForm = <>
    {/* @ts-expect-error The params cannot be left out. */}
    <Form.Form submitter={bioForm} props={{ defaultHtml: '' }} />
    {/* @ts-expect-error The html the editor starts from cannot be left out. */}
    <Form.Form submitter={bioFormBound} />
    {/* @ts-expect-error A default value the sub-entry's data does not have. */}
    <Form.Form submitter={bioFormBound} props={{ defaultHtml: '' }} defaultValues={{ html: '' }} />
    {/* @ts-expect-error The implementation params are bound with the owner's capability. */}
    <Form.Form submitter={bioFormBound} props={own} implementationParams={{ userId: 1 }} />
    {/* @ts-expect-error The authorizer's data is bound with the owner's capability. */}
    <Form.Form submitter={bioFormBound} props={own} authorizerData={{ userId: 1 }} />
</>

// @ts-expect-error The params are the sub-entry's.
export const refusedParams = Submitter.bind(bioForm, { params: { id: 1 } })

// A plain submitter of an owner's implementation is bound with its implementation params beside its params.

export const BioSubmitter = Submitter.fromCapability({ capability: ownerCapabilities.updateBio }, ({ Field }) => (
    <Field kind="richText" name="markdown" label="Innhold" />
))
export const ParagraphSubmitter = Submitter.fromCapability({ capability: ownerCapabilities.updateParagraph })
export const RemoveBioSubmitter = Submitter.fromCapability({ capability: ownerCapabilities.removeBio })

const paragraph1 = { paragraphId: 1 }
const user1 = { userId: 1 }

export const takenBySubmitters = <>
    <Form.Form
        submitter={Submitter.bind(BioSubmitter, {
            params: { paragraphId: 1 },
            implementationParams: { userId: 1 },
            authorizerData: { userId: 1 },
        })}
        autosave
    />
    <Form.Form submitter={Submitter.bind(ParagraphSubmitter, { params: { paragraphId: 1 } })} />
    <Form.Form submitter={Submitter.bind(RemoveBioSubmitter, { params: paragraph1, implementationParams: user1 })} />
</>

export const refusedBySubmitters = <>
    {/* @ts-expect-error The implementation params cannot be left out. */}
    <Form.Form submitter={Submitter.bind(BioSubmitter, { params: paragraph1, authorizerData: user1 })} />
    {/* @ts-expect-error The implementation params of a capability that takes no data cannot be left out. */}
    <Form.Form submitter={Submitter.bind(RemoveBioSubmitter, { params: paragraph1 })} />
</>

export const refusedBySubmitterBindings = [
    // @ts-expect-error The implementation params are the capability's.
    Submitter.bind(BioSubmitter, { implementationParams: { userId: '1' }, params: paragraph1, authorizerData: user1 }),
    // @ts-expect-error A capability without implementation params is given none.
    Submitter.bind(ParagraphSubmitter, { implementationParams: { userId: 1 }, params: paragraph1 }),
]

export function RemoveBioButton() {
    const removeBio = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(ownerClientCapabilities, 'removeBio'),
        { implementationParams: { userId: 1 } },
    ))
    return <button onClick={() => void removeBio.run({ params: { paragraphId: 1 } })}>Fjern</button>
}
