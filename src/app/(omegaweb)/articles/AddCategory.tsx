'use client'
import { CreateArticleCategorySubmitter } from './ArticleCategorySubmitters'
import { Form } from '@/components/Form/Form'

export default function AddCategory() {
    return <Form.Form submitter={CreateArticleCategorySubmitter} refreshOnSuccess closePopUpOnSuccess="CreateCategory" />
}
