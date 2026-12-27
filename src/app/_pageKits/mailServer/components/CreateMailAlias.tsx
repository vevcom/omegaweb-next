import { CreateMailAliasSubmitter } from './MailAliasSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

/** The form creating an alias. Who the creator makes the owners is checked on submit. */
export default function CreateMailAlias({
    config,
    domains,
    defaultDomain,
}: {
    config: MailServerPagesConfig,
    domains: string[],
    defaultDomain: string,
}) {
    return <Form.Form
        submitter={Submitter.bind(CreateMailAliasSubmitter, { authorizerData: { ownerVisibility: { requirements: [] } } })}
        title="Opprett nytt alias"
        submitText="Opprett"
        defaultValues={{ domain: defaultDomain }}
        navigateWith={config}
        refreshOnSuccess
        props={{ domains }}
    />
}
