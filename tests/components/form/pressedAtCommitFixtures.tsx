'use client'
import { notificationChannelKinds } from '@/app/(omegaweb)/admin/notification-channels/NotificationChannelKinds'
import { roomMemberKinds } from '@/components/Chat/SpaceAdmin/SpaceSubSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { jobAdKinds } from '@/components/JobAds/JobAdKinds'
import { ledgerAccountKinds } from '@/components/Ledger/Accounts/LedgerAccountKinds'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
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
    addUsers: { data: z.object({ userIds: z.array(z.number()).min(1) }), authorizer: Require.nothing() },
    offer: { data: z.object({ availableMethods: notificationMethodSchema }), authorizer: Require.nothing() },
    advertise: { data: z.object({ companyId: z.number() }), authorizer: Require.nothing() },
})

const capabilities = defineCapabilities(contract, {
    setPaid: makeAction(defineOperation(contract.setPaid, {
        operation: ({ params, data }) => void received.push({ ...params, ...data }),
    })),
    saveQuotas: makeAction(defineOperation(contract.saveQuotas, { operation: ({ data }) => void received.push(data) })),
    pick: makeAction(defineOperation(contract.pick, { operation: ({ data }) => void received.push(data) })),
    pickUsers: makeAction(defineOperation(contract.pickUsers, { operation: ({ data }) => void received.push(data) })),
    choosePassword: makeAction(defineOperation(contract.choosePassword, {
        operation: ({ data }) => void received.push(data),
    })),
    upload: makeAction(defineOperation(contract.upload, { operation: ({ data }) => void received.push(data) })),
    confirm: makeAction(defineOperation(contract.confirm, { operation: ({ data }) => void received.push(data) })),
    rename: makeAction(defineOperation(contract.rename, {
        operation: ({ params, data }) => void received.push({ ...params, ...data }),
    })),
    addGroups: makeAction(defineOperation(contract.addGroups, { operation: ({ data }) => void received.push(data) })),
    addUsers: makeAction(defineOperation(contract.addUsers, { operation: ({ data }) => void received.push(data) })),
    offer: makeAction(defineOperation(contract.offer, { operation: ({ data }) => void received.push(data) })),
    advertise: makeAction(defineOperation(contract.advertise, { operation: ({ data }) => void received.push(data) })),
})

/** As the registration list's "Marker betalt": a hidden field whose value comes from the defaults, and a button. */
export const SetPaidSubmitter = Form.Submitter({ capability: capabilities.setPaid }, ({ Field }) => (
    <Field kind="hidden" name="manuallyPaid" label="Betalt" />
))

export const QuotasSubmitter = Form.Submitter({ capability: capabilities.saveQuotas }, ({ List, Field }) => (
    <List name="quotas"><Field kind="string" name="quotas.name" label="Navn" /></List>
))

/** A list whose rows are named in an issue shown at the field above it. */
export const NamedQuotasSubmitter = Form.Submitter({ capability: capabilities.saveQuotas }, ({ List, Field }) => <>
    <Field kind="hidden" name="quotas" label="Kvoter" />
    <List name="quotas" namedBy="name"><Field kind="string" name="quotas.name" label="Navn" /></List>
</>)

const options = [{ value: 3, label: 'VIP' }, { value: 4, label: 'Gjest' }]

export const SelectSubmitter = Form.Submitter({ capability: capabilities.pick }, ({ Field }) => (
    <Field kind="select" name="quotaId" label="Kvote" options={options} />
))

export const DropdownSubmitter = Form.Submitter({ capability: capabilities.pick }, ({ Field }) => (
    <Field kind="dropdown" name="quotaId" label="Kvote" options={options} />
))

export const UsersSubmitter = Form.Submitter({ capability: capabilities.pickUsers }, ({ Field }) => (
    <Field kind="users" name="userIds" label="Brukere" />
))

export const PasswordSubmitter = Form.Submitter({ capability: capabilities.choosePassword }, ({ Field }) => (
    <Field kind="password" name="password" label="Passord" />
))

export const FileSubmitter = Form.Submitter({ capability: capabilities.upload }, ({ Field }) => (
    <Field kind="file" name="file" label="Fil" />
))

export const StepSubmitter = Form.Submitter(
    { capability: capabilities.confirm },
    ({ Step }) => (props: { beforeSave: () => Awaitable<string | void> }) => <Step beforeSave={props.beforeSave} />,
)

/** Mounted with `autosave`, as a bio that saves itself. */
export const RenameSubmitter = Form.Submitter({ capability: capabilities.rename }, ({ Field }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="note" label="Notat" />
</>)

/** As "Legg til gruppe" of a ledger account. */
export const OneGroupSubmitter = Form.Submitter(
    { capability: capabilities.addGroups, kinds: ledgerAccountKinds },
    ({ Field }) => <Field kind="oneGroup" name="addGroupIds" label="Gruppe" options={options} />,
)

/** The one-group select shown by a box ticked, as a field a form shows by the value of another. */
export const ShownGroupSubmitter = Form.Submitter(
    { capability: capabilities.addGroups, kinds: ledgerAccountKinds },
    ({ Field, Show }) => <>
        <Field kind="boolean" name="grouped" label="Med gruppe" />
        <Show field="grouped" is={true}>
            <Field kind="oneGroup" name="addGroupIds" label="Gruppe" options={options} />
        </Show>
    </>,
)

/** As adding a member to a room of a chat space. */
export const OneUserSubmitter = Form.Submitter(
    { capability: capabilities.addUsers, kinds: roomMemberKinds },
    ({ Field }) => <Field kind="oneUser" name="userIds" label="Medlem" options={options} />,
)

/** As the methods of a notification channel, under a parent that offers e-mail alone. */
export const MethodsSubmitter = Form.Submitter(
    { capability: capabilities.offer, kinds: notificationChannelKinds },
    ({ Field }) => (
        <Field
            kind="methods"
            name="availableMethods"
            label="Metoder"
            editable={{ email: true, emailWeekly: false, push: false }}
        />
    ),
)

/** As the company of a job ad, picked beside the form. */
export const SelectedCompanySubmitter = Form.Submitter(
    { capability: capabilities.advertise, kinds: jobAdKinds },
    ({ Field }) => <Field kind="selectedCompany" name="companyId" label="Bedrift" />,
)
