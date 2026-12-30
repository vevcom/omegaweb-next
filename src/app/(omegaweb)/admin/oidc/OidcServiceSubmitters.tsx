'use client'
import { oidcServiceKinds } from './OidcServiceKinds'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { oidcServiceCapabilities } from '@/capabilities/auth/oidc/services/capabilities'
import { scopesAvailableForDynamicServices } from '@/services/auth/oidc/services/constants'

const scopeLabels = {
    openid: 'Hvem som logger inn (openid)',
    profile: 'Navn og brukernavn (profile)',
    email: 'E-postadressen (email)',
    roles: 'Rollene den leser, som brukeren har (roles)',
} satisfies Record<typeof scopesAvailableForDynamicServices[number], string>

// No service signs anyone in without openid, so it is always ticked.
const scopeOptions = scopesAvailableForDynamicServices.map(scope => ({
    value: scope, label: scopeLabels[scope], disabled: scope === 'openid',
}))

const callbackAddressesLabel = 'Adresser tjenesten tar imot innlogginger på, én på hver linje'

export const CreateOidcServiceSubmitter = Submitter.fromCapability({
    capability: oidcServiceCapabilities.create,
    kinds: oidcServiceKinds,
}, ({ Field, Result }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="clientId" label="Klient-ID" />
    <Field kind="lines" name="redirectUris" label={callbackAddressesLabel} placeholder="https://" />
    <Form.Section legend="Hva tjenesten får vite">
        <Field kind="choices" name="scopes" label="Hva tjenesten får vite" options={scopeOptions} />
    </Form.Section>
    <Form.Text>
        Gi tjenesten en hemmelighet hvis den kjører på en server. En app på telefonen kan ikke holde på en.
        Klient-ID-en og dette valget kan ikke endres etterpå.
    </Form.Text>
    <Field kind="boolean" name="withSecret" label="Gi tjenesten en hemmelighet" />
    <Result>{created => created && (created.secret === null
        ? <p>Tjenesten er lagt til.</p>
        : <ShownSecret secret={created.secret} />
    )}</Result>
</>)

export const UpdateOidcServiceSubmitter = Submitter.fromCapability({
    capability: oidcServiceCapabilities.update,
    kinds: oidcServiceKinds,
}, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="lines" name="redirectUris" label={callbackAddressesLabel} />
    <Form.Section legend="Hva tjenesten får vite">
        <Field kind="choices" name="scopes" label="Hva tjenesten får vite" options={scopeOptions} />
    </Form.Section>
</>)

export const SetRolesOfOidcServiceSubmitter = Submitter.fromCapability({
    capability: oidcServiceCapabilities.setRoles,
}, ({ Field }) => ({ options }: { options: { value: number, label: string }[] }) => <>
    <Form.Text>
        Tjenesten får vite hvilke av disse brukeren har, og ingen andre. Den får bare vite det når det er krysset av for
        rollene over.
    </Form.Text>
    <Field kind="choices" name="roleIds" label="Roller tjenesten leser" options={options} />
    <Field kind="hidden" name="basedOnRoleIds" label="Rollene siden ble åpnet med" />
</>)

export const RenewOidcServiceSecretSubmitter = Submitter.fromCapability({
    capability: oidcServiceCapabilities.renewSecret,
}, ({ Result }) => <>
    <Form.Text>Den gamle hemmeligheten slutter å virke med en gang du lager en ny.</Form.Text>
    <Result>{renewed => renewed && <ShownSecret secret={renewed.secret} />}</Result>
</>)

export const DestroyOidcServiceSubmitter = Submitter.fromCapability({
    capability: oidcServiceCapabilities.destroy,
})

function ShownSecret({ secret }: { secret: string }) {
    return <div role="status">
        <p>Hemmeligheten vises bare nå, så ta vare på den før du lukker:</p>
        <code className="block my-2 p-2 bg-base-200 rounded-inner break-all select-all">{secret}</code>
    </div>
}
