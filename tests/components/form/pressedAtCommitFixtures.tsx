'use client'
import { notificationChannelKinds } from '@/app/(omegaweb)/admin/notification-channels/NotificationChannelKinds'
import { Submitter } from '@/components/Submitter/Submitter'
import { jobAdKinds } from '@/components/JobAds/JobAdKinds'
import { onePickedKind } from '@/components/FormKinds/OnePickedKind'
import { Form } from '@/components/Form/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { notificationMethodSchema } from '@/services/notifications/channels/subservice/schemas'
import { z } from 'zod'
import type { Awaitable } from '@/lib/awaitable'

// Forms whose values are there from the start, by their defaults or by what a kind shows, for a press in the commit.

/** What the actions were given, in the order they were given. */
export const received: unknown[] = []

const quota = z.object({ name: z.string(), places: z.number().positive() })

const contract = defineContract('pressedAtCommitTest', {
    setPaid: {
        params: z.object({ registrationId: z.number() }),
        data: z.object({ manuallyPaid: z.boolean() }),
        authorizer: Require.nothing(),
    },
    saveQuotas: { data: z.object({ quotas: z.array(quota) }), authorizer: Require.nothing() },
    pick: { data: z.object({ quotaId: z.number() }), authorizer: Require.nothing() },
    pickUsers: { data: z.object({ userIds: z.array(z.number()) }), authorizer: Require.nothing() },
    choosePassword: { data: z.object({ password: z.string() }), authorizer: Require.nothing() },
    upload: { data: z.object({ file: z.instanceof(File).optional() }), authorizer: Require.nothing() },
    confirm: { data: z.object({ note: z.string().optional() }), authorizer: Require.nothing() },
    rename: {
        params: z.object({ id: z.number() }),
        data: z.object({ name: z.string(), note: z.string() }),
        authorizer: Require.nothing(),
    },
    addGroups: {
        data: z.object({ grouped: z.boolean().optional(), addGroupIds: z.array(z.number()).min(1).optional() }),
        authorizer: Require.nothing(),
    },
    offer: { data: z.object({ availableMethods: notificationMethodSchema }), authorizer: Require.nothing() },
    advertise: { data: z.object({ companyId: z.number() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    setPaid: makeAction(defineOperation(contract.setPaid, {
        read: false,
        operation: ({ params, data }) => void received.push({ ...params, ...data }),
    })),
    saveQuotas: makeAction(defineOperation(contract.saveQuotas, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
    pick: makeAction(defineOperation(contract.pick, { read: false, operation: ({ data }) => void received.push(data) })),
    pickUsers: makeAction(defineOperation(contract.pickUsers, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
    choosePassword: makeAction(defineOperation(contract.choosePassword, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
    upload: makeAction(defineOperation(contract.upload, { read: false, operation: ({ data }) => void received.push(data) })),
    confirm: makeAction(defineOperation(contract.confirm, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
    rename: makeAction(defineOperation(contract.rename, {
        read: false,
        operation: ({ params, data }) => void received.push({ ...params, ...data }),
    })),
    addGroups: makeAction(defineOperation(contract.addGroups, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
    offer: makeAction(defineOperation(contract.offer, { read: false, operation: ({ data }) => void received.push(data) })),
    advertise: makeAction(defineOperation(contract.advertise, {
        read: false,
        operation: ({ data }) => void received.push(data),
    })),
})

/** As the registration list's "Marker betalt": a hidden field whose value comes from the defaults, and a button. */
export const SetPaidSubmitter = Submitter.fromCapability({ capability: capabilities.setPaid }, ({ Field }) => (
    <Field kind="hidden" name="manuallyPaid" label="Betalt" />
))

export const QuotasSubmitter = Submitter.fromCapability({ capability: capabilities.saveQuotas }, ({ List, Field }) => (
    <List name="quotas"><Field kind="string" name="quotas.name" label="Navn" /></List>
))

/** A list whose rows are named in an issue shown at the field above it. */
export const NamedQuotasSubmitter = Submitter.fromCapability({ capability: capabilities.saveQuotas }, ({ List, Field }) => <>
    <Field kind="hidden" name="quotas" label="Kvoter" />
    <List name="quotas" namedBy="name"><Field kind="string" name="quotas.name" label="Navn" /></List>
</>)

const options = [{ value: 3, label: 'VIP' }, { value: 4, label: 'Gjest' }]

export const SelectSubmitter = Submitter.fromCapability({ capability: capabilities.pick }, ({ Field }) => (
    <Field kind="select" name="quotaId" label="Kvote" options={options} />
))

export const DropdownSubmitter = Submitter.fromCapability({ capability: capabilities.pick }, ({ Field }) => (
    <Field kind="dropdown" name="quotaId" label="Kvote" options={options} />
))

export const UsersSubmitter = Submitter.fromCapability({ capability: capabilities.pickUsers }, ({ Field }) => (
    <Field kind="users" name="userIds" label="Brukere" />
))

export const PasswordSubmitter = Submitter.fromCapability({ capability: capabilities.choosePassword }, ({ Field }) => (
    <Field kind="password" name="password" label="Passord" />
))

export const FileSubmitter = Submitter.fromCapability({ capability: capabilities.upload }, ({ Field }) => (
    <Field kind="file" name="file" label="Fil" />
))

export const StepSubmitter = Submitter.fromCapability(
    { capability: capabilities.confirm },
    ({ Step }) => (props: { beforeSave: () => Awaitable<string | void> }) => <Step beforeSave={props.beforeSave} />,
)

/** Mounted with `autosave`, as a bio that saves itself. */
export const RenameSubmitter = Submitter.fromCapability({ capability: capabilities.rename }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="note" label="Notat" />
</>)

const onePickedKinds = { ...Form.kinds, onePicked: onePickedKind }

/** As "Legg til gruppe" of a ledger account, and adding a member to a room of a chat space. */
export const OnePickedSubmitter = Submitter.fromCapability(
    { capability: capabilities.addGroups, kinds: onePickedKinds },
    ({ Field }) => <Field kind="onePicked" name="addGroupIds" label="Gruppe" options={options} />,
)

/** The select of one shown by a box ticked, as a field a form shows by the value of another. */
export const ShownGroupSubmitter = Submitter.fromCapability(
    { capability: capabilities.addGroups, kinds: onePickedKinds },
    ({ Field, Show }) => <>
        <Field kind="boolean" name="grouped" label="Med gruppe" />
        <Show field="grouped" is={true}>
            <Field kind="onePicked" name="addGroupIds" label="Gruppe" options={options} />
        </Show>
    </>,
)

/** As the methods of a notification channel, under a parent that offers e-mail alone. */
export const MethodsSubmitter = Submitter.fromCapability(
    { capability: capabilities.offer, kinds: notificationChannelKinds },
    ({ Field }) => (
        <Field
            kind="methods"
            name="availableMethods"
            label="Metoder"
            editable={{ email: true, emailWeekly: false, push: false, feed: false }}
        />
    ),
)

/** As the company of a job ad, picked beside the form. */
export const SelectedCompanySubmitter = Submitter.fromCapability(
    { capability: capabilities.advertise, kinds: jobAdKinds },
    ({ Field }) => <Field kind="selectedCompany" name="companyId" label="Bedrift" />,
)
