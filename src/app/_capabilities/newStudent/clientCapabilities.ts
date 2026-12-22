'use client'
import { newStudentCapabilities } from '@/capabilities/newStudent/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const newStudentClientCapabilities = ClientCapabilities.from(newStudentCapabilities)
