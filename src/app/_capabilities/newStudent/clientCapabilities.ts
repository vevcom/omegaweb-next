'use client'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const newStudentClientCapabilities = ClientCapabilities.from(newStudentCapabilities)
