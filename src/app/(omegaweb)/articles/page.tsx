import AddCategory from './AddCategory'
import { CreateArticleCategorySubmitter } from './ArticleCategorySubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ImageCard from '@/components/ImageCard/ImageCard'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { appHref } from '@/lib/sites/href'

const { page, generateMetadata } = serverPage({
    operation: async () => articleCategoryOperations.readAll({}),
    metadata: () => ({ title: 'Artikler' }),
    render: ({ data: categories }) => (
        <PageWrapper headerItem={
            <Form.Allowed submitter={CreateArticleCategorySubmitter}>
                <AddHeaderItemPopUp popUpKey="CreateCategory">
                    <AddCategory />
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
                                href={appHref(`/articles/${category.name}`)}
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
