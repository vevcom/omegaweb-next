'use client'
import { newsVisibility } from './newsVisibility'
import { CreateNewsField, CreateNewsSubmitter } from './newsSubmitters'
import { appHref } from '@/lib/sites/href'

export default function AddNews() {
    return (
        <div className="min-w-[20vw]">
            <CreateNewsSubmitter navigateWith={appHref('/news')} submitText="Lag nyhet">
                <CreateNewsField kind="string" name="name" label="Navn" />
                <CreateNewsField kind="text" name="description" label="Beskrivelse" />
                {/*
                  * The levels are collected here rather than after the fact: a news article created
                  * with an empty admin level would be administrable by anyone until it was narrowed.
                  */}
                <div className="flex flex-col gap-[0.5rem]">
                    <h3>{newsVisibility.admin.heading}</h3>
                    <CreateNewsField kind="adminVisibility" name="visibilityAdminRequirements" />
                    <h3>{newsVisibility.regular.heading}</h3>
                    <CreateNewsField kind="regularVisibility" name="visibilityRegularRequirements" />
                </div>
            </CreateNewsSubmitter>
        </div>
    )
}
