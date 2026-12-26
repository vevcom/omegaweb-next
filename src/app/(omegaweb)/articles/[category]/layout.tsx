import SideBar from './SideBar'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import GroupsProvider from '@/contexts/Groups'
import { articleCategoryServerCapabilities } from '@/capabilities/articleCategories/serverCapabilities'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { runCapability } from '@/auth/authorizer/capabilities'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    operation: async ({ params, session }: LayoutOperationArgs<{ category: string }>) => {
        const category = await articleCategoryServerCapabilities.read({
            params: { name: decodeURIComponent(params.category) },
        })
        // The side bar's settings change both levels of the visibility, under the authorizer of the update.
        const mayChangeVisibility = runCapability(session, {
            capability: articleCategoryCapabilities.update,
            authorizerData: { visibility: category.visibility },
        }).authorized
        const groups = mayChangeVisibility
            ? await groupServerCapabilities.readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
            : null
        return { category, groups }
    },
    render: ({ data: { category, groups }, children }) => (
        <GroupsProvider groups={groups}>
            <div className="relative isolate overflow-y-hidden flex-1">
                {/* These routes do not go through PageWrapper, so the nav's title has to be set here -
                    in the layout, so it covers both the category page and the articles under it. */}
                <PageTitleSetter title={category.name} />
                <SideBar category={category}>
                    {children}
                </SideBar>
            </div>
        </GroupsProvider>
    ),
})
