# Dates and timezones

Server-side code (services, lib, server components) only ever works with real instants —
comparisons, storage and duration arithmetic via `Date`/`Date.now()`/`.getTime()`. It never reads
or constructs calendar/clock fields (day, month, hour, ...) through the host's local timezone: the
server always runs in UTC, so local fields there are meaningless. Display is the only place a
timezone matters, and it must always be explicit — normally `Europe/Oslo`, since almost everything
shown (event times, deadlines, transaction timestamps) is org-wide and must look the same to every
viewer, not shift with their device's zone. The one sanctioned exception is native HTML
`date`/`datetime-local` `<input>`s, which are inherently browser-local by the input itself
(`DateInput`/`displayDefaultInputValue.ts`).

- To make a date, use an ISO string, `Date.UTC(...)`, instant arithmetic (`Date.now() + ms`), or
  Luxon's `DateTime`. `new Date(year, month, ...)` reads its fields in the host's local timezone.
- To show a single field, use `osloDateTime(date)` from `@/lib/dates/oslo`, a Luxon `DateTime` fixed
  to Europe/Oslo. The local getters, such as `getDate`, are not for `src/services/` and `src/lib/`.
- To show a date, use `displayDate(date)` from `@/lib/dates/displayDate` for a ready-made Norwegian
  string, or give `toLocaleString` and its kin a `timeZone` yourself.

ESLint refuses the calls that go wrong (`eslint.config.ts`), and says what to use instead.
