# Følg opp betalinger som stoppet

Noen ganger klarer ikke nettsidene å gjøre ferdig en betaling selv. Da havner saken her, og et menneske må ordne den.

1. Velg **Administrasjon** i menyen, og så **Trenger oppfølging**.
2. Les hva som er galt under **Problem**, og hvilken **Transaksjon** eller **Betaling** det gjelder. Dra tabellen
   sidelengs på telefon.
3. Ordne saken, for eksempel ved å betale tilbake pengene eller snakke med den det gjelder.
4. Skriv hva du gjorde, i **Hva ble gjort?**, og trykk **Løs**.

Saken forsvinner fra lista. **Løs** retter ingenting i seg selv. Trykk derfor først når saken er ordnet.

## Hva problemet kan være

- «Stripe-betaling er bestridt (dispute) av kortholder.»: den som eier kortet, har klaget til banken.
- «Stripe-betaling ble refundert.»: pengene er betalt tilbake til kortet.
- «Tidsavbrutt transaksjon kunne ikke kanselleres automatisk.»: betalingen ble aldri ferdig, og ble heller ikke
  avbrutt.
- «Betaling gikk gjennom, men ble ikke brukt og kunne ikke tilbakebetales automatisk.»: personen har betalt uten å få
  det de betalte for.
- «Hytta ble dobbeltbooket av en annen reservasjon mens betalingen pågikk for booking …»: gjesten skal ha pengene
  tilbake. Finn dem under [bookingene](../skap-og-hytta/bookinger.md).
- «Fullføringshook for CABIN_BOOKING feilet etter vellykket betaling.»: noen har betalt for hytta, men har kanskje ikke
  fått bekreftelsen. Be VevCom finne ut hvem det er og om bookingen gjelder, og si fra til personen.
- «Transaksjon markert som vellykket summerer ikke til null.»: tallene i føringen stemmer ikke. Det må VevCom rette. Trykk
  ikke **Løs** før de har gjort det.

Forstår du ikke hva som er galt, spør du VevCom.

## Hvis det ikke virker

- «Ingen saker trenger oppfølging akkurat nå.»: alt er ordnet.
- «String must contain at least 1 character(s)»: skriv hva du gjorde, før du trykker **Løs**.
- «Denne saken er allerede løst.»: en annen har tatt den. Last siden på nytt.
