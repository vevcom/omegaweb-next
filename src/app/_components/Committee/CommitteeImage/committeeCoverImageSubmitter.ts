'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { ImageSubSubmitter } from '@/cms/CmsImage/imageSubSubmitter'

export const CommitteeCoverImageSubmitter = ImageSubSubmitter.implement(committeeCapabilities.article.coverImage)
