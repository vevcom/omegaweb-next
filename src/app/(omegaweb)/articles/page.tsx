import AddCategory from './AddCategory'
import { CreateArticleCategorySubmitter } from './ArticleCategorySubmitters'
import { articleCategoryHref } from './articleCategoryHref'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ImageCard from '@/components/ImageCard/ImageCard'
import { articleCategoryServerCapabilities } from '@/capabilities/articleCategories/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'

const { page, generateMetadata } = serverPage({
    operation: async () => articleCategoryServerCapabilities.readAll({}),
    capabilities: () => ({
        create: { capability: articleCategoryCapabilities.create },
    }),
    metadata: () => ({ title: 'Artikler' }),
    render: ({ data: categories, allowed }) => (
        <PageWrapper createItem={
            <Form.Allowed submitter={CreateArticleCategorySubmitter}>
                <AddHeaderItemPopUp popUpKey="CreateCategory">
                    <div className="min-w-[50vw]">
                        <WithGroups
                            when={allowed.create.authorized}
                            fallback={<Skeleton className="h-[30rem] w-full" />}
                        >
                            <AddCategory />
                        </WithGroups>
                    </div>
                </AddHeaderItemPopUp>
            </Form.Allowed>
        }>
            <main className="image-card-list">
                {
                    categories.length ? (
                        categories.map((category) => (
                            <ImageCard
                                key={category.id}
                                title={category.name}
                                href={articleCategoryHref(category)}
                                image={category.coverImage}
                            >
                                {category.description}
                            </ImageCard>
                        ))
                    ) : (
                        <i>
                                Ingen kategorier å vise
                        </i>
                    )
                }
            </main>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
