'use client'
import { texts } from './texts'
import { texts as switcherTexts } from '@/components/LanguageSwitcher/texts'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { useLanguage } from '@/contexts/Language'
import { languageOptions } from '@/lib/languages'

const UpdateLanguageSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.updateLanguage },
    ({ Field }) => (
        <Field kind="select" name="language" label={switcherTexts.language} options={languageOptions} />
    ),
)

export default function LanguageForm({ username }: { username: string }) {
    return (
        <Form.Form
            submitter={Submitter.bind(UpdateLanguageSubmitter, {
                params: { username },
                authorizerData: { userField: { username } },
            })}
            defaultValues={{ language: useLanguage() }}
            submitText={texts.save}
            refreshOnSuccess
        />
    )
}
