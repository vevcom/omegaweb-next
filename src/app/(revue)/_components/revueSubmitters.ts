'use client'
import { revueGroupsAtOrdersKind, tickedRevueGroupOrderKind } from './RevueGroupOrderKinds'
import { revueKinds } from './RevueKinds'
import { revueLinks } from '@/app/(revue)/links'
import { revueAdminLinks } from '@/app/(revue)/revue/(static-theme)/admin/links'
import { Form } from '@/components/Form/Declared/Form'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import type { AppHref } from '@/lib/sites/href'

/** The year a revue had when its settings were opened, and whether they stand on its page or its admin page. */
export type RevueSettingsOn = { year: number, on: 'revue' | 'admin' }

/** Where a revue is made: from the frontpage, which goes to the new revue, or on the admin page, which lists it. */
export type RevueCreatedOn = 'frontpage' | 'admin'

export const {
    Submitter: UpdateRevueSubmitter,
    Field: UpdateRevueField,
    Values: UpdateRevueValues,
    Editable: UpdateRevueEditable,
} = Form.Submitter({
    capability: revueCapabilities.update,
    kinds: revueKinds,
    // A revue's year is its address, so a new year goes to it.
    navigateOnSuccess: (saved, { year, on }: RevueSettingsOn, updated) => {
        if (updated.year === year) return null
        return on === 'admin' ? revueAdminLinks.revue(updated) : revueLinks.revue(updated)
    },
})

export const {
    Submitter: CreateRevueSubmitter,
    Field: CreateRevueField,
    List: CreateRevueList,
    Values: CreateRevueValues,
    Editable: CreateRevueEditable,
    Allowed: CreateRevueAllowed,
} = Form.Submitter({
    capability: revueCapabilities.create,
    kinds: { ...revueKinds, revueGroupsAtOrders: revueGroupsAtOrdersKind, tickedRevueGroupOrder: tickedRevueGroupOrderKind },
    navigateOnSuccess: (saved, on: RevueCreatedOn, created) => (on === 'frontpage' ? revueLinks.revue(created) : null),
})

export const { Submitter: DestroyRevueSubmitter } = Form.Submitter({
    capability: revueCapabilities.destroy,
    navigateOnSuccess: (saved, afterDestroy: AppHref) => afterDestroy,
})
