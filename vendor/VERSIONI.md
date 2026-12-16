# Librerie in `vendor/`

Copiate dal registro npm, senza modifiche (tranne la riga `sourceMappingURL`, tolta perché
le mappe non sono incluse). Prima di aggiornare una libreria, chiedere al socio.

| File | Pacchetto | Versione | Origine nel pacchetto | Integrità del pacchetto (npm `dist.integrity`) |
|------|-----------|----------|-----------------------|-----------------------------------------------|
| `dexie.mjs` | `dexie` | 4.4.7 | `dist/modern/dexie.min.mjs` | `sha512-wemFiCl3DTCnfzyqepUTX1ugbYbkTrw3aEZOG7YjAOUoEQB5g5PrEywPzk5JpbX/SxqQ9IvjUpxCDIEjoOWEfA==` |
| `chart.umd.min.js` | `chart.js` | 4.6.3 | `dist/chart.umd.min.js` | `sha512-KbF9XJ3USE/eqhh5yNJh5fNIu/yDtVabYaNk2SueG86wpmN4XPAp+EAiOsTMQWdvnhUEDfvqd3RJuM37cWEKXg==` |
| `pico.min.css` | `@picocss/pico` | 2.1.1 | `css/pico.min.css` | `sha512-kIDugA7Ps4U+2BHxiNHmvgPIQDWPDU4IeU6TNRdvXQM1uZX+FibqDQT2xUOnnO2yq/LUHcwnGlu1hvf4KfXnMg==` |

Per verificare un pacchetto: `npm pack <pacchetto>@<versione>` e confrontare
`openssl dgst -sha512 -binary <file>.tgz | base64` con il valore qui sopra.
