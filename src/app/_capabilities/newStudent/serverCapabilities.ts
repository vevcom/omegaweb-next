import '@ow-server-only'
import { newStudentCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { newStudentOperations } from '@/services/newStudent/operations'

export const newStudentServerCapabilities = ServerCapabilities.from(newStudentCapabilities, newStudentOperations)
