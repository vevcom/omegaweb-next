import { articleCategoryVisibility } from '@/app/(omegaweb)/articles/articleCategoryVisibility'
import {
    AddArticleToCategorySubmitter,
    DestroyArticleCategorySubmitter,
    UpdateArticleCategoryField,
    UpdateArticleCategoryStep,
    UpdateArticleCategorySubmitter,
} from '@/app/(omegaweb)/articles/articleCategorySubmitters'
import PopUp from '@/components/PopUp/PopUp'
import useAuthorizer from '@/hooks/useAuthorizer'
import useSiteRouter from '@/hooks/useSiteRouter'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { appHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCog } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedArticleCategoryWithVisibility } from '@/services/articleCategories/types'

type PropTypes = {
    category: ExpandedArticleCategoryWithVisibility
}

export default function EditCategory({ category }: PropTypes) {
    const { push, refresh } = useSiteRouter()
    const authorizerData = { visibility: category.visibility }
    // These decide the list items and the pop-up around the forms, which render nothing for one who may not.
    const canAddArticle = useAuthorizer({
        capability: articleCategoryCapabilities.addArticleToCategory,
        authorizerData,
    }).authorized
    const canUpdate = useAuthorizer({
        capability: articleCategoryCapabilities.update,
        authorizerData,
    }).authorized
    const canDestroy = useAuthorizer({
        capability: articleCategoryCapabilities.destroy,
    }).authorized
    const canUpdateRegularLevel = useAuthorizer({
        capability: articleCategoryCapabilities.visibility.updateRegularLevel,
        authorizerData,
    }).authorized
    const canUpdateAdminLevel = useAuthorizer({
        capability: articleCategoryCapabilities.visibility.updateAdminLevel,
        authorizerData,
    }).authorized

    return (
        <>
            {
                canAddArticle && (
                    <li>
                        <AddArticleToCategorySubmitter
                            params={{ id: category.id }}
                            authorizerData={authorizerData}
                            submitText="Lag ny artikkel"
                            refreshOnSuccess
                        />
                    </li>
                )
            }
            {
                (canUpdate || canUpdateRegularLevel || canUpdateAdminLevel) && (
                    <PopUp
                        popUpKey="editCategory"
                        showButtonClass="
                            w-[30px] h-[30px] absolute top-[2em] right-[1em]
                            max-mobile:top-[1em]
                            bg-transparent border-none text-base-content transition-colors duration-300 ease-in-out
                            hover:cursor-pointer hover:text-primary
                        "
                        showButtonContent={
                            <FontAwesomeIcon icon={faCog} />
                        }
                    >
                        <UpdateArticleCategorySubmitter
                            className="w-[50vw]"
                            params={{ id: category.id }}
                            authorizerData={authorizerData}
                            defaultValues={{ name: category.name, description: category.description || '' }}
                            submitText="Oppdater"
                        >
                            {/* A page under the old name is gone, and one under the same name is read again. */}
                            <UpdateArticleCategoryStep afterSave={updated => {
                                push(appHref(`/articles/${updated.name}`))
                                refresh()
                            }} />
                            <UpdateArticleCategoryField kind="string" name="name" label="Navn" />
                            <UpdateArticleCategoryField
                                kind="text"
                                name="description"
                                label="Beskrivelse"
                                className="min-h-[150px]"
                            />
                        </UpdateArticleCategorySubmitter>
                        <div className="flex flex-col gap-4 mt-[1em]">
                            <articleCategoryVisibility.Forms
                                doubleLevelVisibility={category.visibility}
                                visibilityIds={{ regular: category.visibilityRegularId, admin: category.visibilityAdminId }}
                                implementationParams={{ id: category.id }}
                            />
                        </div>
                    </PopUp>
                )
            }
            {
                canDestroy && (
                    <li>
                        <DestroyArticleCategorySubmitter
                            params={{ id: category.id }}
                            navigateWith={appHref('/articles')}
                            submitText="Slett kategori"
                            submitColor="error"
                            confirmation={{
                                confirm: true,
                                text: 'Er du sikker på at du vil slette denne kategorien?',
                            }}
                        />
                    </li>
                )
            }
        </>
    )
}
