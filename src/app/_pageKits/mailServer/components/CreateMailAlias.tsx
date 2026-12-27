import { CreateMailAliasSubmitter } from './MailAliasSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPages } from '@/pageKits/mailServer/config'

/** The form creating an alias. Who the creator makes the owners is checked on submit. */
export default function CreateMailAlias({
    pages,
    domains,
    defaultDomain,
}: {
    pages: MailServerPages,
    domains: string[],
    defaultDomain: string,
}) {
    return <Form.Form
        submitter={Submitter.bind(CreateMailAliasSubmitter, { authorizerData: { ownerVisibility: { requirements: [] } } })}
        title="Opprett nytt alias"
        submitText="Opprett"
        defaultValues={{ domain: defaultDomain }}
        navigateWith={pages}
        refreshOnSuccess
        props={{ domains }}
    />
}
