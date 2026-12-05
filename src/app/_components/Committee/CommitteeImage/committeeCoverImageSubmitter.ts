'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementCmsImageSubmitter } from '@/components/Cms/CmsImage/CmsImageSubmitter'

export const committeeCoverImageSubmitter = implementCmsImageSubmitter(committeeCapabilities.article.coverImage)
