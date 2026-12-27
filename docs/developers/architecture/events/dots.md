# Dots at events

## The numbers

**The numbers of the rules of dots at events** are said once, in `eventDotRules` (`src/services/events/dotRules.ts`), which the browser reads too: what active dots cost a user who registers, `atRegistration`, and the most each may be given at once for not showing up, `mostAtOnce`.

Changing one there changes what is refused and what is said of it, so no number of them is written anywhere else, not in a text a user reads either.

How long a dot lasts is not a matter of events, and is `dotBaseDurationDays` in `src/services/dots/constants.ts`.
