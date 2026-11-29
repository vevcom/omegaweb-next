'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cmsLinkContract } from '@/cms/links/contract'

/** The link editor's form, which an owner's submitter made with `LinkSubSubmitter.implement` around the link saves. */
export const [LinkSubSubmitter, LinkField] = Form.SubSubmitter({ subContract: cmsLinkContract.update })
