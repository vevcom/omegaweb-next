'use client'
import { articleCategoryVisibility } from './articleCategoryVisibility'
import { CreateArticleCategoryField, CreateArticleCategorySubmitter } from './articleCategorySubmitters'

export default function AddCategory() {
    return (
        <CreateArticleCategorySubmitter className="min-w-[50vw]" refreshOnSuccess>
            <CreateArticleCategoryField kind="string" name="name" label="Navn" />
            <CreateArticleCategoryField kind="text" name="description" label="Beskrivelse" className="min-h-[100px]" />
            <div className="flex flex-col gap-[0.5rem]">
                <h3>{articleCategoryVisibility.admin.heading}</h3>
                <CreateArticleCategoryField
                    kind="adminVisibility"
                    name="visibilityAdminRequirements"
                    label={articleCategoryVisibility.admin.heading}
                />
                <h3>{articleCategoryVisibility.regular.heading}</h3>
                <CreateArticleCategoryField
                    kind="regularVisibility"
                    name="visibilityRegularRequirements"
                    label={articleCategoryVisibility.regular.heading}
                />
            </div>
        </CreateArticleCategorySubmitter>
    )
}
