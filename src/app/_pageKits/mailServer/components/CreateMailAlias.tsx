import OwnersField from './OwnersField'
import { CreateMailAliasField, CreateMailAliasSubmitter } from './mailAliasSubmitters'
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
    return <CreateMailAliasSubmitter
        title="Opprett nytt alias"
        submitText="Opprett"
        authorizerData={{ ownerVisibility: { requirements: [] } }}
        defaultValues={{ domain: defaultDomain }}
        navigateWith={config}
    >
        <CreateMailAliasField kind="string" name="localPart" label="Alias" />
        <CreateMailAliasField
            kind="select"
            name="domain"
            label="Domene"
            options={domains.map(domain => ({ value: domain, label: `@${domain}` }))}
        />
        <CreateMailAliasField kind="string" name="description" label="Beskrivelse" />
        <OwnersField>
            <CreateMailAliasField kind="owners" name="ownerRequirements" label="Eiere" />
        </OwnersField>
    </CreateMailAliasSubmitter>
}
