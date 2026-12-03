'use client'
import { DestroyDotSubmitter, UpdateDotField, UpdateDotSubmitter } from './dotSubmitters'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { DotExpanded } from '@/services/dots/types'

type PropTypes = {
    dot: DotExpanded,
}

/**
 * A pop up with the forms for changing and deleting a dot, each shown to those its rule lets in.
 * @param dot - The dot to administrate.
 */
export default function DotSettings({ dot }: PropTypes) {
    return (
        <SettingsHeaderItemPopUp popUpKey={`dotSettings ${dot.id}`}>
            <UpdateDotSubmitter
                params={{ id: dot.id }}
                defaultValues={{ value: dot.value, reason: dot.reason }}
                title="Endre prikk"
                submitText="Endre"
                refreshOnSuccess
            >
                <UpdateDotField kind="number" name="value" label="Antall prikker" />
                <UpdateDotField kind="string" name="reason" label="Grunn" />
            </UpdateDotSubmitter>
            <DestroyDotSubmitter
                params={{ id: dot.id }}
                submitText="Slett"
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil slette denne prikken?',
                }}
                refreshOnSuccess
            />
        </SettingsHeaderItemPopUp>
    )
}
