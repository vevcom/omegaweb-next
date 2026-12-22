'use client'
import { articleCategoryVisibility } from './articleCategoryVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faX } from '@fortawesome/free-solid-svg-icons'
import type { AppHref } from '@/lib/sites/href'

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
    navigateOnSuccess: (saved, articlesHref: AppHref) => articlesHref,
})

export const AddArticleToCategorySubmitter = Submitter.fromCapability({
    capability: articleCategoryCapabilities.addArticleToCategory,
})

export const RemoveArticleFromCategorySubmitter = Submitter.fromCapability(
    { capability: articleCategoryCapabilities.removeArticleFromCategory },
    ({ Step }) => ({ afterSave }: { afterSave: () => void }) => <>
        {/* The article removed may be the one shown, so the category's page is gone to at once. */}
        <Step afterSave={afterSave} />
        <Form.UnstyledSubmitButton
            className="
                w-[20px] h-[20px] bg-error border-none rounded-full cursor-pointer transition-[background] duration-500
                flex justify-center items-center
                hover:bg-[color-mix(in_srgb,var(--color-error),black_10%)]
            "
        >
            <FontAwesomeIcon icon={faX} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>,
)
