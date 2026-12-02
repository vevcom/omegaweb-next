'use client'
import { shopVisibility } from './shopVisibility'
import { CreateShopField, CreateShopSubmitter } from './shopSubmitters'
import { appHref } from '@/lib/sites/href'

export default function CreateShopForm() {
    return <CreateShopSubmitter
        navigateWith={appHref('/shop')}
        className="min-w-[50vw]"
        submitText="Lag ny butikk"
    >
        <CreateShopField kind="string" name="name" label="Butikk" />
        <CreateShopField kind="string" name="description" label="Beskrivelse" />
        {/*
          * The levels are collected here rather than after the fact: a shop created with an empty
          * admin level would be administrable by anyone until it was narrowed.
          */}
        <div className="flex flex-col gap-[0.5rem]">
            <h3>{shopVisibility.admin.heading}</h3>
            <CreateShopField kind="adminVisibility" name="visibilityAdminRequirements" />
            <h3>{shopVisibility.regular.heading}</h3>
            <CreateShopField kind="regularVisibility" name="visibilityRegularRequirements" />
        </div>
    </CreateShopSubmitter>
}
