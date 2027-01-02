import type { MailHandler } from '@/services/mail/send/mailHandler'

declare global {

   /** Only `MailHandler` itself reads and writes it. */
   var mailHandler: MailHandler
}
