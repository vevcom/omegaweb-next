'use client'
import { revueGroupOrderKind } from '@/app/(revue)/_components/RevueGroupOrderKinds'
import { Form } from '@/components/Form/Declared/Form'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'

export const {
    Submitter: AddRevueGroupToRevueSubmitter,
    Field: AddRevueGroupToRevueField,
    Values: AddRevueGroupToRevueValues,
} = Form.Submitter({
    capability: revueGroupCapabilities.addToRevue,
    kinds: { ...Form.kinds, revueGroupOrder: revueGroupOrderKind },
})

export const { Submitter: RemoveRevueGroupFromRevueSubmitter } = Form.Submitter({
    capability: revueGroupCapabilities.removeFromRevue,
})
