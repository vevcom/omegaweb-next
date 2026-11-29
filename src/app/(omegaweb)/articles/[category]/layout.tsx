import SideBar from './SideBar'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import GroupsProvider from '@/contexts/Groups'
import PopUpProvider from '@/contexts/PopUp'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { articleCategoryAuth } from '@/services/articleCategories/auth'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    operation: async ({ params, session }: LayoutOperationArgs<{ category: string }>) => {
        const category = await articleCategoryOperations.read({ params: { name: decodeURIComponent(params.category) } })
        const mayChangeVisibility =
            articleCategoryAuth.updateRegularLevel.data({ visibility: category.visibility }).auth(session).authorized
            || articleCategoryAuth.updateAdminLevel.data({ visibility: category.visibility }).auth(session).authorized
        const groups = mayChangeVisibility
            ? await readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } })
            : null
        return { category, groups }
    },
    render: ({ data: { category, groups }, children }) => (
        <GroupsProvider groups={groups}>
            {/* Outside the isolated wrapper, so that a pop-up it shows covers the navigation too. */}
            <PopUpProvider>
                <div className="relative isolate overflow-y-hidden flex-1">
                    {/* These routes do not go through PageWrapper, so the nav's title has to be set here -
                        in the layout, so it covers both the category page and the articles under it. */}
                    <PageTitleSetter title={category.name} />
                    <SideBar category={category}>
                        {children}
                    </SideBar>
                </div>
            </PopUpProvider>
        </GroupsProvider>
    ),
})
