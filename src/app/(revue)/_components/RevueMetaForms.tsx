'use client'
import { DestroyRevueSubmitter, UpdateRevueSubmitter } from './RevueSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { RevueSettingsOn } from './RevueSubmitters'
import type { AppHref } from '@/lib/sites/href'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'

type PropTypes = {
    revue: { id: number, year: number, name: string } & RevuePalette,
    closePopUpOnSuccess?: string,
    /** Which site's page of the revue to go to once its year is changed, as its year is its address. */
    on: RevueSettingsOn['on'],
    /** Where to go once the revue is gone. */
    hrefAfterDestroy: AppHref,
}

/** A revue's year, name and colours to change, and the revue to delete, each to those its rule lets in. */
export default function RevueMetaForms({ revue, closePopUpOnSuccess, on, hrefAfterDestroy }: PropTypes) {
    const params = { revueId: revue.id }

    return <div className="flex flex-col gap-8 min-w-[min(24rem,80vw)]">
        <Form.Form
            submitter={Submitter.bind(UpdateRevueSubmitter, { params })}
            defaultValues={{
                year: revue.year,
                name: revue.name,
                themeBackground: revue.themeBackground,
                themePrimary: revue.themePrimary,
                themeSecondary: revue.themeSecondary,
                themeAccent: revue.themeAccent,
            }}
            title="Innstillinger"
            submitText="Lagre"
            closePopUpOnSuccess={closePopUpOnSuccess}
            // The layout holds the revue's theme and stays on a push to the same year, so only a refresh repaints it.
            refreshOnSuccess
            navigateWith={{ year: revue.year, on }}
            props={{ palette: revue }}
        />
        <Form.Form
            submitter={Submitter.bind(DestroyRevueSubmitter, { params })}
            submitText="Slett revy"
            submitColor="error"
            closePopUpOnSuccess={closePopUpOnSuccess}
            navigateWith={hrefAfterDestroy}
            confirmation={{
                confirm: true,
                text: `Vil du slette ${revue.name}? Gruppene og medlemmene deres blir som de er.`,
            }}
        />
    </div>
}
