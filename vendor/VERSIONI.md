# Librerie in `vendor/`

Copiate dal registro npm, senza modifiche (tranne la riga `sourceMappingURL`, tolta perché
le mappe non sono incluse). Prima di aggiornare una libreria, chiedere al socio.

| File | Pacchetto | Versione | Origine nel pacchetto | Integrità del pacchetto (npm `dist.integrity`) |
|------|-----------|----------|-----------------------|-----------------------------------------------|
| `dexie.mjs` | `dexie` | 4.4.7 | `dist/modern/dexie.min.mjs` | `sha512-wemFiCl3DTCnfzyqepUTX1ugbYbkTrw3aEZOG7YjAOUoEQB5g5PrEywPzk5JpbX/SxqQ9IvjUpxCDIEjoOWEfA==` |
| `chart.umd.min.js` | `chart.js` | 4.6.3 | `dist/chart.umd.min.js` | `sha512-KbF9XJ3USE/eqhh5yNJh5fNIu/yDtVabYaNk2SueG86wpmN4XPAp+EAiOsTMQWdvnhUEDfvqd3RJuM37cWEKXg==` |
| `inter/inter-latin-wght-normal.woff2` (+ `inter/LICENSE.txt`, licenza SIL OFL 1.1) | `@fontsource-variable/inter` | 5.3.2 | `files/inter-latin-wght-normal.woff2` | `sha512-uCZvVMkXSHx/ZIfx4ahVFFH1iyI+Lm2utPI5X12NXXfoAjWBm50tC6N9clm5vBrAl0Fm0sa5Vrnr1qYGcEs67A==` |

Per verificare un pacchetto: `npm pack <pacchetto>@<versione>` e confrontare
`openssl dgst -sha512 -binary <file>.tgz | base64` con il valore qui sopra.

Pico CSS è stato tolto il 17/12/2026 con il nuovo design: tutto lo stile è in `css/style.css`.
