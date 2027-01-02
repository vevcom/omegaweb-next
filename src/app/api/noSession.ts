import '@ow-server-only'
import { Session } from '@/auth/session/Session'

/** For a route no session takes part in, so none is looked up. */
export const noSession = () => Promise.resolve(Session.empty())
