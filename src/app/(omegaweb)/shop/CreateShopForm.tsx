'use client'
import { CreateShopSubmitter } from './ShopSubmitters'
import { Form } from '@/components/Form/Form'

export default function CreateShopForm() {
    return <Form.Form
        submitter={CreateShopSubmitter}
        className="min-w-[50vw]"
        submitText="Lag ny butikk"
    />
}
