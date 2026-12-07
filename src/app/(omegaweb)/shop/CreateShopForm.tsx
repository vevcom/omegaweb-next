'use client'
import { CreateShopSubmitter } from './ShopSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { appHref } from '@/lib/sites/href'

export default function CreateShopForm() {
    return <Form.Form
        submitter={CreateShopSubmitter}
        navigateWith={appHref('/shop')}
        className="min-w-[50vw]"
        submitText="Lag ny butikk"
    />
}
