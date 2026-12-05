'use client'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { implementCmsParagraphSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const cabinBookingParagraphSubmitter = implementCmsParagraphSubmitter(
    cabinBookingCapabilities.cmsParagraphs.updateContent,
)
