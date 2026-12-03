import CreateInterestGroupForm from './CreateInterestGroupForm'
import InterestGroup from './InterestGroup'
import { InterestGroupParagraphSubmitter } from './interestGroupParagraphSubmitter'
import SpecialCmsParagraph from '@/cms/CmsParagraph/SpecialCmsParagraph'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { serverPage } from '@/app/ServerPage'
import { runCapabilities } from '@/auth/authorizer/capabilities'
import type { ExpandedInterestGroup } from '@/services/groups/interestGroups/types'
import type { SessionMaybeUser } from '@/auth/session/Session'

/**
 * What may be done with one interest group: its section, and what its page offers, which `InterestGroup`
 * links to. Whoever may pension it still gets the link to the page of a pensioned group, as bringing it
 * back is reached from there.
 */
function allowedOnInterestGroup(session: SessionMaybeUser, interestGroup: ExpandedInterestGroup) {
    const group = { groupId: interestGroup.groupId, pensioned: interestGroup.group.pensioned }
    return runCapabilities(session, {
        editArticleSection: { capability: interestGroupCapabilities.articleSection.update, authorizerData: group },
        addMembers: { capability: interestGroupCapabilities.members.addMembers, authorizerData: group },
        removeMembers: { capability: interestGroupCapabilities.members.removeMembers, authorizerData: group },
        setMemberAdmin: { capability: interestGroupCapabilities.members.setMemberAdmin, authorizerData: group },
        setMemberTitle: { capability: interestGroupCapabilities.members.setMemberTitle, authorizerData: group },
        migrate: { capability: interestGroupCapabilities.migration.migrateGroup, authorizerData: group },
        pension: { capability: interestGroupCapabilities.migration.pension },
    })
}

const { page, generateMetadata } = serverPage({
    operation: async () => interestGroupOperations.readMany({}),
    capabilities: () => ({
        create: { capability: interestGroupCapabilities.create },
        editGeneralInfo: { capability: interestGroupCapabilities.cmsParagraphs.updateContent },
    }),
    metadata: () => ({ title: 'Interessegrupper' }),
    render: ({ data: interestGroups, allowed, session }) => (
        <PageWrapper transparent>
            <div>
                <div className="bg-base-100 rounded-round p-4">
                    {allowed.create.authorized && (
                        <AddHeaderItemPopUp popUpKey="Create interest group">
                            <CreateInterestGroupForm/>
                        </AddHeaderItemPopUp>
                    )}
                    <InterestGroupParagraphSubmitter>
                        <SpecialCmsParagraph
                            allowed={{ edit: allowed.editGeneralInfo }}
                            special="INTEREST_GROUP_GENERAL_INFO"
                            readSpecialCmsParagraph={interestGroupOperations.generalInfo.read}
                        />
                    </InterestGroupParagraphSubmitter>
                </div>
                <main className="flex flex-col gap-2 mt-2">
                    {
                        // Pensioned groups are part of the history rather than something to join, so
                        // they are listed after the ones that still run.
                        [...interestGroups]
                            .sort((one, two) => Number(one.group.pensioned) - Number(two.group.pensioned))
                            .map(interestGroup => (
                                <InterestGroup
                                    key={interestGroup.id}
                                    interestGroup={interestGroup}
                                    allowed={allowedOnInterestGroup(session, interestGroup)}
                                />
                            ))
                    }
                </main>
            </div>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
