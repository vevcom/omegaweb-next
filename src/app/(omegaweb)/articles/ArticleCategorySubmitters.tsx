'use client'
import { articleCategoryVisibility } from './articleCategoryVisibility'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { articleRoutes } from '@/app/(omegaweb)/articles/routes'

export const CreateArticleCategorySubmitter = Submitter.fromCapability(
    { capability: articleCategoryCapabilities.create, kinds: articleCategoryVisibility.kinds },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="text" name="description" label="Beskrivelse" className="min-h-[100px]" />
        <div className="flex flex-col gap-[0.5rem]">
            <h3>{articleCategoryVisibility.admin.heading}</h3>
            <Field kind="adminVisibility" name="visibilityAdminRequirements" />
            <h3>{articleCategoryVisibility.regular.heading}</h3>
            <Field kind="regularVisibility" name="visibilityRegularRequirements" />
        </div>
    </>,
)

export const UpdateArticleCategorySubmitter = Submitter.fromCapability(
    { capability: articleCategoryCapabilities.update },
    ({ Field, Step }) => ({ afterSave }: { afterSave: (updated: { name: string }) => void }) => <>
        {/* A page under the old name is gone, and one under the same name is read again. */}
        <Step afterSave={afterSave} />
        <Field kind="string" name="name" label="Navn" />
        <Field kind="text" name="description" label="Beskrivelse" className="min-h-[150px]" />
    </>,
)

export const DestroyArticleCategorySubmitter = Submitter.fromCapability({
    capability: articleCategoryCapabilities.destroy,
    navigateOnSuccess: () => articleRoutes.categories.href,
})

export const AddArticleToCategorySubmitter = Submitter.fromCapability({
    capability: articleCategoryCapabilities.addArticleToCategory,
})

export const RemoveArticleFromCategorySubmitter = Submitter.fromCapability(
    { capability: articleCategoryCapabilities.removeArticleFromCategory },
    ({ Step }) => ({ articleName, afterSave }: { articleName: string, afterSave: () => void }) => <>
        {/* The article removed may be the one shown, so the category's page is gone to at once. */}
        <Step afterSave={afterSave} />
        <Form.SubmitButton.Icon.Delete
            size="s"
            label={`Slett artikkelen ${articleName}`}
            confirmation={`Er du sikker på at du vil slette artikkelen «${articleName}»? Dette kan ikke angres.`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)
