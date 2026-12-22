'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { companyUserCapabilities } from '@/capabilities/careers/companies/users/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const CreateCompanyUserSubmitter = Submitter.fromCapability({
    capability: companyUserCapabilities.create,
}, ({ Field }) => <>
    <Field kind="string" name="firstname" label="Fornavn" />
    <Field kind="string" name="lastname" label="Etternavn" />
    <Field kind="string" name="email" label="E-post" />
    <Field kind="boolean" name="admin" label="Administrator for bedriften" />
    <Form.Text>
        <p>Brukeren får en e-post med en lenke for å velge passord.</p>
    </Form.Text>
</>)

export const UpdateCompanyUserSubmitter = Submitter.fromCapability({
    capability: companyUserCapabilities.update,
}, ({ Field }) => <>
    <Field kind="string" name="firstname" label="Fornavn" />
    <Field kind="string" name="lastname" label="Etternavn" />
</>)

export const UpdateCompanyUserRoleSubmitter = Submitter.fromCapability({
    capability: companyUserCapabilities.updateRole,
}, ({ Field }) => <>
    <Field kind="boolean" name="admin" label="Administrator for bedriften" />
    <Field kind="boolean" name="active" label="Aktiv" />
    <Form.Text>
        <p>
            En administrator registrerer og endrer bedriftens brukere. En deaktivert bruker kan ikke
            logge inn.
        </p>
    </Form.Text>
</>)

export const DestroyCompanyUserSubmitter = Submitter.fromCapability({
    capability: companyUserCapabilities.destroy,
    navigateOnSuccess: (saved, usersHref: AppHref) => usersHref,
})
