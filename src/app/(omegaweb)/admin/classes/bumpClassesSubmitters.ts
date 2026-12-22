'use client'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'

export const BumpClassesSubmitter = Submitter.fromCapability({ capability: classCapabilities.bumpClasses })
