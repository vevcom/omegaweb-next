'use client'
import { Form } from '@/components/Form/Declared/Form'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'

export const [CreateBulshitSubmitter, CreateBulshitField] = Form.Submitter({ capability: bulshitCapabilities.create })
