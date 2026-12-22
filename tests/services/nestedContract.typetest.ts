import { Require } from '@/auth/authorizer/Require'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract, defineSubContract } from '@/services/serviceContract'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { z } from 'zod'
import type { ImplementedEntry, Rule, RuleData } from '@/services/serviceContract'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Equal<Left, Right> =
    (<Probe>() => Probe extends Left ? 1 : 2) extends (<Probe>() => Probe extends Right ? 1 : 2) ? true : false

function expectTrue<Check extends true>(): Check | void {}

const partId = z.object({ partId: z.number() })
const text = z.object({ text: z.string() })
const ownerId = z.object({ ownerId: z.number() })
const permitted = Require.permission('OMEGAQUOTES_USE')
const ownedByUser = Require.userId().permission('OMEGAQUOTES_USE')
const noCheck = { ownershipCheck: () => true }
const userOfOwner = {
    authorizerData: ({ implementationParams }: { implementationParams: { ownerId: number } }) => ({
        userId: implementationParams.ownerId,
    }),
    ownershipCheck: () => true,
}

// Three sub-contracts, each held whole by the next: an article holds its sections, which hold a
// part. Every update has the same schemas, so only the marks tell them apart.

const partContract = defineSubContract('nestedPart', {
    update: { params: partId, data: text },
    destroy: { params: partId },
})
const lookalikePartContract = defineSubContract('nestedLookalikePart', {
    update: { params: partId, data: text },
    destroy: { params: partId },
})
const sectionContract = defineSubContract('nestedSection', {
    update: { params: partId, data: text },
    part: partContract,
    otherPart: lookalikePartContract,
})
const articleContract = defineSubContract('nestedArticle', {
    update: { params: partId, data: text },
    cover: partContract.update,
    sections: sectionContract,
})

defineSubContract('nestedMisspelt', {
    part: partContract,
    // @ts-expect-error A misspelt key of an entry beside a sub-contract held whole.
    misspelt: { parms: partId },
})

const partOperations = {
    update: defineSubOperation(partContract.update, { operation: ({ params }) => params.partId }),
    destroy: defineSubOperation(partContract.destroy, { operation: ({ params }) => params.partId }),
}
const lookalikePartOperations = {
    update: defineSubOperation(lookalikePartContract.update, { operation: ({ params }) => params.partId }),
}
const sectionOperations = {
    update: defineSubOperation(sectionContract.update, { operation: ({ params }) => params.partId }),
}
const articleOperations = {
    update: defineSubOperation(articleContract.update, { operation: ({ params }) => params.partId }),
}

// The owner implements the article once, its rules grouped as the sub-contracts are.

const owner = defineContract('nestedOwner', {
    article: articleContract.implement({
        implementationParams: ownerId,
        authorizers: {
            update: ownedByUser,
            cover: ownedByUser,
            sections: {
                update: permitted,
                part: { update: ownedByUser, destroy: permitted },
                otherPart: { update: ownedByUser, destroy: permitted },
            },
        },
    }),
    rename: { params: ownerId, data: text, authorizer: permitted },
})

articleContract.implement({
    implementationParams: ownerId,
    authorizers: {
        update: permitted,
        cover: permitted,
        // @ts-expect-error Two levels down: the sections' update has no rule.
        sections: {
            part: { update: permitted, destroy: permitted },
            otherPart: { update: permitted, destroy: permitted },
        },
    },
})

articleContract.implement({
    implementationParams: ownerId,
    authorizers: {
        update: permitted,
        cover: permitted,
        sections: {
            update: permitted,
            // @ts-expect-error Three levels down: the part's destroy has no rule.
            part: { update: permitted },
            otherPart: { update: permitted, destroy: permitted },
        },
    },
})

articleContract.implement({
    implementationParams: ownerId,
    // @ts-expect-error A rule where the sub-contract holds a sub-contract.
    authorizers: { update: permitted, cover: permitted, sections: permitted },
})

// Marks and rules are inferred through every level, with no generics written.

partOperations.update.implement(owner.article.cover, userOfOwner)
sectionOperations.update.implement(owner.article.sections.update, noCheck)
partOperations.update.implement(owner.article.sections.part.update, userOfOwner)
partOperations.destroy.implement(owner.article.sections.part.destroy, noCheck)
articleOperations.update.implement(owner.article.update, userOfOwner)

expectTrue<Equal<RuleData<typeof owner.article.sections.part.update.authorizer>, RuleData<typeof ownedByUser>>>()
expectTrue<Equal<typeof owner.article.sections.part.update.implementationParams, typeof ownerId>>()

// @ts-expect-error Three levels down the rule still needs its data.
partOperations.update.implement(owner.article.sections.part.update, noCheck)

// Entries of the same schemas at different paths are told apart.

// @ts-expect-error The article's update is not the section's.
sectionOperations.update.implement(owner.article.update, userOfOwner)
// @ts-expect-error The section's update is not the part's.
partOperations.update.implement(owner.article.sections.update, noCheck)
// @ts-expect-error The part's update is not the section's.
sectionOperations.update.implement(owner.article.sections.part.update, userOfOwner)
// @ts-expect-error The part's update is not its destroy.
partOperations.destroy.implement(owner.article.sections.part.update, userOfOwner)

// A wrong sub-contract's implementation at a nested key is refused.

// @ts-expect-error The lookalike's update, whose schemas and keys are the part's.
partOperations.update.implement(owner.article.sections.otherPart.update, userOfOwner)

// A factory of the part's operations, written as the sub-services' factories are, takes the
// implementation of the part wherever it stands, and no other.

type PartKey = Exclude<keyof typeof partContract, 'implement'>

function implementPart<EntryRule extends Rule, Marks extends Record<PartKey, unknown>>(
    part: {
        readonly [Key in keyof Marks]: ImplementedEntry<
            (typeof partContract)[Key & PartKey], Marks[Key], EntryRule, typeof ownerId
        >
    },
) {
    return part
}

implementPart(owner.article.sections.part)
implementPart(partContract.implement({
    implementationParams: ownerId,
    authorizers: { update: permitted, destroy: permitted },
}))
// @ts-expect-error The lookalike's implementation, two levels down.
implementPart(owner.article.sections.otherPart)
// @ts-expect-error The sections' implementation, which holds the part.
implementPart(owner.article.sections)

// A contract nests plain groups to any depth. A misspelt key is refused at each depth, and a rule
// written in an entry with a check of its own keeps its data type.

const plain = defineContract('nestedPlain', {
    outer: {
        filtered: { authorizer: Require.filter(() => ({ id: 1 })) },
        inner: {
            filtered: { authorizer: Require.filter(() => ({ id: 1 })) },
            update: { params: partId, data: text, authorizer: permitted },
        },
        update: { params: partId, data: text, authorizer: permitted },
    },
    update: { params: partId, data: text, authorizer: permitted },
})

expectTrue<Equal<RuleData<typeof plain.outer.filtered.authorizer>, RuleData<typeof Require>>>()
expectTrue<Equal<RuleData<typeof plain.outer.inner.filtered.authorizer>, RuleData<typeof Require>>>()

defineOperation(plain.outer.inner.filtered, {
    operation: ({ prisma }, prismaWhereFilter) => {
        expectTrue<Equal<typeof prismaWhereFilter, { id: number } | undefined>>()
        return prisma.user.count({ where: prismaWhereFilter })
    },
})

const inline = defineContract('nestedInline', {
    deep: { deeper: { destroy: partContract.destroy.implement({ authorizer: Require.filter(() => ({ id: 1 })) }) } },
})
expectTrue<Equal<RuleData<typeof inline.deep.deeper.destroy.authorizer>, RuleData<typeof Require>>>()
partOperations.destroy.implement(inline.deep.deeper.destroy, noCheck)

defineContract('nestedMisspeltTwo', {
    outer: {
        // @ts-expect-error Two levels down.
        update: { parms: partId, authorizer: permitted },
    },
})

const partsInGroup = defineContract('nestedPartsInGroup', {
    outer: {
        update: {
            params: partId,
            data: text,
            authorizer: Require.filter(() => ({ id: 1 })),
            softCheck: defineSoftCheck<{ text?: string }>({ text: true }, () => undefined),
        },
    },
})
expectTrue<Equal<RuleData<typeof partsInGroup.outer.update.authorizer>, RuleData<typeof Require>>>()
void partsInGroup

defineContract('nestedGroupsKeyedAsParts', {
    outer: {
        // @ts-expect-error A group keyed `data`, in which a rule written in place would lose its data type.
        data: { read: { authorizer: Require.filter(() => ({ id: 1 })) } },
        // @ts-expect-error A group keyed `params`.
        params: { read: { authorizer: Require.filter(() => ({ id: 1 })) } },
        // @ts-expect-error A group keyed `softCheck`.
        softCheck: { read: { authorizer: Require.filter(() => ({ id: 1 })) } },
        // @ts-expect-error A group keyed `implementationParams`, which the lint rule takes for a part of a capability.
        implementationParams: { read: { authorizer: permitted } },
        // @ts-expect-error A group keyed `action`, which the lint rule takes for a part of a capability.
        action: { read: { authorizer: permitted } },
        // @ts-expect-error A group keyed `name`, which an entry already made holds.
        name: { read: { authorizer: Require.filter(() => ({ id: 1 })) } },
        inner: {
            // @ts-expect-error Deeper.
            data: { read: { authorizer: permitted } },
            // @ts-expect-error Deeper.
            params: { read: { authorizer: permitted } },
            // @ts-expect-error Deeper.
            softCheck: { read: { authorizer: permitted } },
            // @ts-expect-error Deeper.
            implementationParams: { read: { authorizer: permitted } },
            // @ts-expect-error Deeper.
            action: { read: { authorizer: permitted } },
        },
    },
})

defineContract('nestedGroupKeyedAuthorizer', {
    outer: {
        // @ts-expect-error A group keyed `authorizer`, which would make `outer` an entry.
        authorizer: { read: { authorizer: permitted } },
    },
})

const keyedAuthorizerSubContract = defineSubContract('nestedKeyedAuthorizer', { authorizer: partContract })
defineContract('nestedHeldKeyedAuthorizer', {
    // @ts-expect-error The implementation of a sub-contract that holds one on the key `authorizer`.
    held: keyedAuthorizerSubContract.implement({ authorizers: { authorizer: { update: permitted, destroy: permitted } } }),
})

defineContract('nestedMisspeltThree', {
    outer: {
        inner: {
            // @ts-expect-error Three levels down, where an entry without its rule is no entry and no group.
            update: { params: partId, authorizr: permitted },
        },
    },
})

defineContract('nestedImplementedMisspelt', {
    outer: {
        inner: {
            update: {
                ...partContract.update.implement({ authorizer: permitted }),
                // @ts-expect-error An implemented entry takes what implement gives it and no more.
                ownershipCheck: () => true,
            },
        },
    },
})

// The operations and the capabilities mirror the contract.

const plainOperations = {
    update: defineOperation(plain.update, { operation: () => null }),
    outer: {
        update: defineOperation(plain.outer.update, { operation: () => null }),
        inner: { update: defineOperation(plain.outer.inner.update, { operation: () => null }) },
    },
}
const plainActions = {
    update: makeAction(plainOperations.update),
    outerUpdate: makeAction(plainOperations.outer.update),
    innerUpdate: makeAction(plainOperations.outer.inner.update),
}

const plainCapabilities = defineCapabilities(plain, {
    update: plainActions.update,
    outer: { update: plainActions.outerUpdate, inner: { update: plainActions.innerUpdate } },
})
expectTrue<Equal<typeof plainCapabilities.outer.inner.update.action, typeof plainActions.innerUpdate>>()
expectTrue<Equal<typeof plainCapabilities.outer.inner.filtered.action, undefined>>()
void plainCapabilities.outer.inner.update.action

defineCapabilities(plain, {
    // @ts-expect-error The update two levels down, under the update one level down.
    outer: { update: plainActions.innerUpdate },
})
defineCapabilities(plain, {
    // @ts-expect-error The update one level down, under the update two levels down.
    outer: { inner: { update: plainActions.outerUpdate } },
})
defineCapabilities(plain, {
    // @ts-expect-error A misspelt key three levels down.
    outer: { inner: { updat: plainActions.innerUpdate } },
})

const ownerActions = {
    sectionUpdate: makeAction(sectionOperations.update.implement(owner.article.sections.update, noCheck)),
    partUpdate: makeAction(partOperations.update.implement(owner.article.sections.part.update, userOfOwner)),
    cover: makeAction(partOperations.update.implement(owner.article.cover, userOfOwner)),
    otherPartUpdate: makeAction(
        lookalikePartOperations.update.implement(owner.article.sections.otherPart.update, userOfOwner),
    ),
}

const ownerCapabilities = defineCapabilities(owner, {
    article: {
        cover: ownerActions.cover,
        sections: {
            update: ownerActions.sectionUpdate,
            part: { update: ownerActions.partUpdate },
            otherPart: { update: ownerActions.otherPartUpdate },
        },
    },
})
const ownerClientCapabilities = ClientCapabilities.from(ownerCapabilities)

defineCapabilities(owner, {
    // @ts-expect-error The section's update under the part's.
    article: { sections: { part: { update: ownerActions.sectionUpdate } } },
})

// The UI of a sub-service takes the capability where its entry is, at any depth.

const PartSubmitter = Submitter.fromContract({ entry: partContract.update })
const SectionSubmitter = Submitter.fromContract({ entry: sectionContract.update })

const ofOwner = { userId: 1 }
const article = ClientCapabilities.bind(ClientCapabilities.under(ownerClientCapabilities, 'article'), {
    implementationParams: { ownerId: 1 },
    authorizerData: {
        update: ofOwner,
        cover: ofOwner,
        sections: { part: { update: ofOwner }, otherPart: { update: ofOwner } },
    },
})
const sections = ClientCapabilities.under(article, 'sections')

export const implementedNested = {
    part: Submitter.setCapability(
        PartSubmitter,
        ClientCapabilities.under(ClientCapabilities.under(sections, 'part'), 'update'),
    ),
    cover: Submitter.setCapability(PartSubmitter, ClientCapabilities.under(article, 'cover')),
    section: Submitter.setCapability(SectionSubmitter, ClientCapabilities.under(sections, 'update')),
    partAsSection: Submitter.setCapability(
        SectionSubmitter,
        // @ts-expect-error The part's capability is not the section's.
        ClientCapabilities.under(ClientCapabilities.under(sections, 'part'), 'update'),
    ),
    lookalikePart: Submitter.setCapability(
        PartSubmitter,
        // @ts-expect-error The lookalike's capability, three levels down.
        ClientCapabilities.under(ClientCapabilities.under(sections, 'otherPart'), 'update'),
    ),
}

// The capabilities of a whole implementation, held to the sub-contract through its groups.

const singleRule = defineContract('nestedSingleRule', {
    article: articleContract.implement({
        implementationParams: ownerId,
        authorizers: {
            update: permitted,
            cover: permitted,
            sections: {
                update: permitted,
                part: { update: permitted, destroy: permitted },
                otherPart: { update: permitted, destroy: permitted },
            },
        },
    }),
})
const singleRuleCapabilities = defineCapabilities(singleRule, {})
const singleRuleClientCapabilities = ClientCapabilities.from(singleRuleCapabilities)

function takeArticleCapabilities(capabilities: ClientCapabilities.Of<typeof articleContract, never>) {
    return capabilities
}
function takeSectionCapabilities(capabilities: ClientCapabilities.Of<typeof sectionContract, never>) {
    return capabilities
}

const singleRuleArticle = ClientCapabilities.bind(ClientCapabilities.under(singleRuleClientCapabilities, 'article'), {
    implementationParams: { ownerId: 1 },
})

takeArticleCapabilities(singleRuleArticle)
takeSectionCapabilities(ClientCapabilities.under(singleRuleArticle, 'sections'))
// @ts-expect-error The sections' capabilities are not the article's.
takeArticleCapabilities(ClientCapabilities.under(singleRuleArticle, 'sections'))
// @ts-expect-error The article's capabilities are not the sections'.
takeSectionCapabilities(singleRuleArticle)
