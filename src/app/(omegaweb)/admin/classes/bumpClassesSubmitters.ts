'use client'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { Form } from '@/components/Form/Declared/Form'

export const { Submitter: BumpClassesSubmitter } = Form.Submitter({ capability: classCapabilities.bumpClasses })
