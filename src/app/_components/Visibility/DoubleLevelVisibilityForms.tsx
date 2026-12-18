'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/Form'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ImplementationParamsInput, ImplementedCapabilities } from '@/hooks/useCapability'
import type { DoubleLevelVisibilityMatrix, DoubleLevelVisibilityRule } from '@/services/visibility/types'

export const { Submitter: RegularLevelSubSubmitter, Field: RegularLevelField } = Form.SubSubmitter({
    subContract: doubleLevelVisibilityContract.updateRegularLevel,
    kinds: visibilityKinds,
})

export const { Submitter: AdminLevelSubSubmitter, Field: AdminLevelField } = Form.SubSubmitter({
    subContract: doubleLevelVisibilityContract.updateAdminLevel,
    kinds: visibilityKinds,
})

/**
 * Both levels of an owner's double level visibility to change, from the capabilities of the owner's
 * implementation of `doubleLevelVisibilityContract`, with the wording of each level. Each level is
 * placed inside the owner's submitter of it, given the implementation params once and the matrix as
 * the rules' data, and shown to those who may change it.
 */
export function implementDoubleLevelVisibilityForms<ImplementationParams>(
    capabilities: DoubleLevelVisibilityCapabilities<ImplementationParams>,
    { regular, admin }: { regular: LevelWording & { heading: string }, admin: LevelWording & { heading: string } },
) {
    const RegularLevelSubmitter = RegularLevelSubSubmitter.implement(capabilities.updateRegularLevel)
    const AdminLevelSubmitter = AdminLevelSubSubmitter.implement(capabilities.updateAdminLevel)

    return function DoubleLevelVisibilityForms(props: DoubleLevelVisibilityFormsProps<ImplementationParams>) {
        const { doubleLevelVisibility, visibilityIds } = props
        const ruleData = { visibility: doubleLevelVisibility }
        return <>
            <RegularLevelSubmitter {...props} authorizerData={ruleData}>
                <RegularLevelSubSubmitter
                    params={{ visibilityId: visibilityIds.regular }}
                    defaultValues={{ requirements: doubleLevelVisibility.regularLevel.requirements }}
                    className="flex flex-col gap-2 w-auto! min-w-[350px]"
                    submitText="Lagre"
                    submitColor="success"
                    refreshOnSuccess
                >
                    <h3 className="m-0">{regular.heading}</h3>
                    <RegularLevelField
                        kind="visibility"
                        name="requirements"
                        label={regular.heading}
                        verb={regular.verb}
                        everyone={regular.everyone}
                        defaultMembershipRequirements={regular.defaultMembershipRequirements}
                    />
                </RegularLevelSubSubmitter>
            </RegularLevelSubmitter>
            <AdminLevelSubmitter {...props} authorizerData={ruleData}>
                <AdminLevelSubSubmitter
                    params={{ visibilityId: visibilityIds.admin }}
                    defaultValues={{ requirements: doubleLevelVisibility.adminLevel.requirements }}
                    className="flex flex-col gap-2 w-auto! min-w-[350px]"
                    submitText="Lagre"
                    submitColor="success"
                    refreshOnSuccess
                >
                    <h3 className="m-0">{admin.heading}</h3>
                    <AdminLevelField
                        kind="visibility"
                        name="requirements"
                        label={admin.heading}
                        verb={admin.verb}
                        everyone={admin.everyone}
                        defaultMembershipRequirements={admin.defaultMembershipRequirements}
                    />
                </AdminLevelSubSubmitter>
            </AdminLevelSubmitter>
        </>
    }
}

/**
 * The capabilities of an owner's implementation of the whole sub-contract, as `defineCapabilities`
 * gives them on the owner's key. Its rules are given the matrix of both levels, as on the server.
 */
export type DoubleLevelVisibilityCapabilities<ImplementationParams> = ImplementedCapabilities<
    typeof doubleLevelVisibilityContract,
    'updateRegularLevel' | 'updateAdminLevel',
    DoubleLevelVisibilityRule,
    ImplementationParams
>

export type DoubleLevelVisibilityFormsProps<ImplementationParams> =
    & {
        doubleLevelVisibility: DoubleLevelVisibilityMatrix,
        visibilityIds: { regular: number, admin: number },
    }
    & ImplementationParamsInput<ImplementationParams>

export type LevelWording = VisibilityWording
