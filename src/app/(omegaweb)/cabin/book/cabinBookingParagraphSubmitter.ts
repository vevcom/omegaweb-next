'use client'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { ParagraphSubSubmitter } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'

export const CabinBookingParagraphSubmitter = ParagraphSubSubmitter.implement(
    cabinBookingCapabilities.cmsParagraphs.updateContent,
)
