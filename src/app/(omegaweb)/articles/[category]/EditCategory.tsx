'use client'
import { articleCategoryVisibility } from '@/app/(omegaweb)/articles/articleCategoryVisibility'
import {
    DestroyArticleCategorySubmitter,
    UpdateArticleCategorySubmitter,
} from '@/app/(omegaweb)/articles/ArticleCategorySubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import useSiteRouter from '@/hooks/useSiteRouter'
import { articleCategoryHref } from '@/app/(omegaweb)/articles/articleCategoryHref'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCog } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedArticleCategoryWithVisibility } from '@/services/articleCategories/types'

type PropTypes = {
    category: ExpandedArticleCategoryWithVisibility
}

export default function EditCategory({ category }: PropTypes) {
    const { push, refresh } = useSiteRouter()
    const authorizerData = { visibility: category.visibility }
    const update = Submitter.bind(UpdateArticleCategorySubmitter, { authorizerData })

    return (
        <>
            {/* The category and both levels of its visibility are changed under one authorizer, the update's. */}
            <Form.Allowed submitter={update}>
                <PopUp
                    popUpKey="editCategory"
                    ariaLabel={`Innstillinger for ${category.name}`}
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
                        submitter={Submitter.bind(update, { params: { id: category.id } })}
                        className="w-[50vw]"
                        defaultValues={{ name: category.name, description: category.description || '' }}
                        submitText="Oppdater"
                        props={{
                            afterSave: updated => {
                                push(articleCategoryHref(updated))
                                refresh()
                            },
                        }}
                    />
                    <div className="flex flex-col gap-4 mt-[1em]">
                        <articleCategoryVisibility.Forms
                            implementationParams={{ id: category.id }}
                            doubleLevelVisibility={category.visibility}
                            visibilityIds={{ regular: category.visibilityRegularId, admin: category.visibilityAdminId }}
                        />
                    </div>
                </PopUp>
            </Form.Allowed>
            <Form.Allowed submitter={DestroyArticleCategorySubmitter}>
                <li>
                    <Form.Form
                        submitter={Submitter.bind(DestroyArticleCategorySubmitter, { params: { id: category.id } })}
                        submitText="Slett kategori"
                        submitColor="error"
                        confirmation={
                            'Er du sikker på at du vil slette denne kategorien? '
                            + 'Dette sletter også alle artiklene i kategorien.'
                        }
                    />
                </li>
            </Form.Allowed>
        </>
    )
}
