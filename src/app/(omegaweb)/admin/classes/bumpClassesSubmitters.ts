'use client'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { Form } from '@/components/Form/Declared/BoundForm'

export const BumpClassesSubmitter = Form.Submitter({ capability: classCapabilities.bumpClasses })
