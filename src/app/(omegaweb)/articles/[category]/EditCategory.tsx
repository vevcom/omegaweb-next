import {
    articleCategoryVisibility,
    articleCategoryVisibilitySubmitters,
} from '@/app/(omegaweb)/articles/articleCategoryVisibility'
import {
    AddArticleToCategorySubmitter,
    DestroyArticleCategorySubmitter,
    UpdateArticleCategorySubmitter,
} from '@/app/(omegaweb)/articles/ArticleCategorySubmitters'
import { Form } from '@/components/Form/Declared/Form'
import PopUp from '@/components/PopUp/PopUp'
import useSiteRouter from '@/hooks/useSiteRouter'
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

    return (
        <>
            <Form.Allowed submitter={AddArticleToCategorySubmitter} authorizerData={authorizerData}>
                <li>
                    <Form.Form
                        submitter={AddArticleToCategorySubmitter}
                        params={{ id: category.id }}
                        authorizerData={authorizerData}
                        submitText="Lag ny artikkel"
                        refreshOnSuccess
                    />
                </li>
            </Form.Allowed>
            {/* The category and both levels of its visibility are changed by one rule, the update's. */}
            <Form.Allowed submitter={UpdateArticleCategorySubmitter} authorizerData={authorizerData}>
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
                    <Form.Form
                        submitter={UpdateArticleCategorySubmitter}
                        className="w-[50vw]"
                        params={{ id: category.id }}
                        authorizerData={authorizerData}
                        defaultValues={{ name: category.name, description: category.description || '' }}
                        submitText="Oppdater"
                        props={{
                            afterSave: updated => {
                                push(appHref(`/articles/${updated.name}`))
                                refresh()
                            },
                        }}
                    />
                    <div className="flex flex-col gap-4 mt-[1em]">
                        <articleCategoryVisibility.Forms
                            submitters={Form.boundSubmitters(articleCategoryVisibilitySubmitters, {
                                implementationParams: { id: category.id },
                                authorizerData: {
                                    updateRegularLevel: authorizerData,
                                    updateAdminLevel: authorizerData,
                                },
                            })}
                            doubleLevelVisibility={category.visibility}
                            visibilityIds={{ regular: category.visibilityRegularId, admin: category.visibilityAdminId }}
                        />
                    </div>
                </PopUp>
            </Form.Allowed>
            <Form.Allowed submitter={DestroyArticleCategorySubmitter}>
                <li>
                    <Form.Form
                        submitter={DestroyArticleCategorySubmitter}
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
            </Form.Allowed>
        </>
    )
}
