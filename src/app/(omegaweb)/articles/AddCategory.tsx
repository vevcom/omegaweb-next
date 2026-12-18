'use client'
import { CreateArticleCategorySubmitter } from './ArticleCategorySubmitters'
import { Form } from '@/components/Form/Declared/Form'

export default function AddCategory() {
    return <Form.Form submitter={CreateArticleCategorySubmitter} className="min-w-[50vw]" refreshOnSuccess />
}
