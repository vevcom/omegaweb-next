'use client'
import { visibilityKinds } from './VisibilityKinds'
import { Form } from '@/components/Form/Declared/Form'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import type { VisibilityWording } from './VisibilityKinds'
import type { ImplementationParamsInput, ImplementedCapabilities } from '@/hooks/useCapability'
import type { ReactNode } from 'react'
import type {
    DoubleLevelVisibilityMatrix,
    DoubleLevelVisibilityRule,
    VisibilityRequirement,
} from '@/services/visibility/types'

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
 * implementation of `doubleLevelVisibilityContract`, with the wording of each level. In `Forms` each level
 * is placed inside the owner's submitter of it, given the implementation params once and the matrix as
 * the rules' data, and shown to those who may change it. `Allowed` is shown to those who may change
 * either level, given what the owners' submitters are given, such as the button of a pop-up of `Forms`.
 */
export function implementDoubleLevelVisibilityForms<ImplementationParams>(
    capabilities: DoubleLevelVisibilityCapabilities<ImplementationParams>,
    { regular, admin }: { regular: LevelWording & { heading: string }, admin: LevelWording & { heading: string } },
) {
    const RegularLevelSubmitter = RegularLevelSubSubmitter.implement(capabilities.updateRegularLevel)
    const AdminLevelSubmitter = AdminLevelSubSubmitter.implement(capabilities.updateAdminLevel)

    return { Forms, Allowed: Form.anyAllowed(RegularLevelSubmitter.Allowed, AdminLevelSubmitter.Allowed) }

    function Forms(props: DoubleLevelVisibilityFormsProps<ImplementationParams>) {
        const { doubleLevelVisibility, visibilityIds } = props
        return <>
            <Level
                Submitter={RegularLevelSubmitter}
                SubSubmitter={RegularLevelSubSubmitter}
                Field={RegularLevelField}
                wording={regular}
                requirements={doubleLevelVisibility.regularLevel.requirements}
                visibilityId={visibilityIds.regular}
                owner={props}
            />
            <Level
                Submitter={AdminLevelSubmitter}
                SubSubmitter={AdminLevelSubSubmitter}
                Field={AdminLevelField}
                wording={admin}
                requirements={doubleLevelVisibility.adminLevel.requirements}
                visibilityId={visibilityIds.admin}
                owner={props}
            />
        </>
    }

    /** One level: the owner's submitter of it, around the level's sub-submitter and its field. */
    function Level({ Submitter, SubSubmitter, Field, wording, requirements, visibilityId, owner }: {
        Submitter: typeof RegularLevelSubmitter,
        // Only its form, since its `implement` takes the capability of its own level's entry alone.
        SubSubmitter: (props: Parameters<typeof RegularLevelSubSubmitter>[0]) => ReactNode,
        Field: typeof RegularLevelField,
        wording: LevelWording & { heading: string },
        requirements: VisibilityRequirement[],
        visibilityId: number,
        owner: DoubleLevelVisibilityFormsProps<ImplementationParams>,
    }) {
        const { heading, ...editorWording } = wording
        return <Submitter {...owner} authorizerData={{ visibility: owner.doubleLevelVisibility }}>
            <SubSubmitter
                params={{ visibilityId }}
                defaultValues={{ requirements }}
                className="flex flex-col gap-2 w-auto! min-w-[350px]"
                submitText="Lagre"
                submitColor="success"
                refreshOnSuccess
            >
                <h3 className="m-0">{heading}</h3>
                <Field kind="visibility" name="requirements" label={heading} {...editorWording} />
            </SubSubmitter>
        </Submitter>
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
