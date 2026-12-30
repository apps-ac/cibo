# Diario del cibo, versione 1.5.0

App personale: diario dei pasti, calorie e macronutrienti. Pagina statica, funziona offline.

## Metterla online (GitHub Pages)
1. Crea un repository pubblico nuovo, per esempio `diario`.
2. Carica tutto il contenuto dello zip, cartelle `lib` e `icone` comprese.
3. Settings > Pages > Deploy from a branch > `main`, cartella `/ (root)` > Save.
4. Apri `https://NOMEUTENTE.github.io/diario/` in Safari.
5. Condividi > Aggiungi alla schermata Home. Usa sempre l'app da quell'icona: Safari e icona hanno diari separati.

## Dati
- Il diario resta solo sul dispositivo, non finisce su GitHub.
- Altro > Esporta crea una copia. Falla ogni tanto.
- Importa: "Unisci" aggiunge quello che manca, "Sostituisci tutto" rimpiazza.

## File
- `index.html` struttura e stile; `app.js` funzioni; `off.js` Open Food Facts e codici a barre
- `alimenti.js` 1246 alimenti base; `nomi.js` parole comuni della ricerca; `rullo.js` rullo per scegliere i numeri; `piano.js` calcoli dell'obiettivo di peso; `versione.js` numero di versione; `sw.js` uso offline
- `lib/` font Figtree (licenza OFL) e zxing-wasm 3.1.9 (licenza MIT)

## A ogni modifica
Alzare il numero in `versione.js` (e qui sopra): senza, i dispositivi non si aggiornano. Non cambiare la chiave `diario-cibo-v1` in `app.js`: contiene il diario.

## Fonti
- Obiettivo di peso: Mifflin-St Jeor 1990; livelli di attività EFSA; minimi 1200/1500 kcal dalle linee guida AHA/ACC/TOS 2013; ritmo CDC
- Banca dati svizzera dei valori nutritivi V 7.1 (01.07.2026), USAV, valorinutritivi.ch
- Open Food Facts, licenza ODbL, openfoodfacts.org
