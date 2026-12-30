'use client'
import { revueGroupOrderKind } from '@/app/(revue)/_components/RevueGroupOrderKinds'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { groupTypesConfig } from '@/services/groups/constants'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

/** A group of the revue's, or one to put in it, each with its own order, which the order to put it in at starts at. */
export type RevueGroupOfRevue = { id: number, name: string, type: RevueGroupType, order: number }

export const AddRevueGroupToRevueSubmitter = Submitter.fromCapability(
    { capability: revueGroupCapabilities.addToRevue, kinds: { ...Form.kinds, revueGroupOrder: revueGroupOrderKind } },
    ({ Field, Values }) => ({ groupsNotInRevue, first }: AddRevueGroupToRevueProps) => <>
        <Field
            kind="select"
            name="revueGroupId"
            label="Gruppe"
            options={groupsNotInRevue.map(group => ({
                value: group.id,
                label: `${group.name} (${groupTypesConfig[group.type].name.toLowerCase()})`,
            }))}
        />
        <Values of={['revueGroupId']}>
            {([revueGroupId]) => {
                const picked = groupsNotInRevue.find(group => group.id === revueGroupId) ?? first
                return <Field
                    key={picked.id}
                    kind="revueGroupOrder"
                    name="order"
                    label="Orden"
                    revueGroupId={picked.id}
                    defaultOrder={picked.order}
                />
            }}
        </Values>
    </>,
)

export const RemoveRevueGroupFromRevueSubmitter = Submitter.fromCapability(
    { capability: revueGroupCapabilities.removeFromRevue },
    () => ({ groupName }: { groupName: string }) => <>
        <Form.SubmitButton.Icon.Unlink
            label={`Ta ${groupName} ut av revyen`}
            confirmation={`Ta ${groupName} ut av revyen? Gruppen og medlemmene dens blir som de er.`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

/** The groups to put in, and the first of them, which the form starts at. */
type AddRevueGroupToRevueProps = { groupsNotInRevue: RevueGroupOfRevue[], first: RevueGroupOfRevue }
