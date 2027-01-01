# Diario del cibo, versione 1.9.1

App personale: diario dei pasti, calorie e macronutrienti. Pagina statica, funziona offline.

## Metterla online (GitHub Pages)
1. Crea un repository pubblico nuovo, per esempio `diario`.
2. Carica tutto il contenuto dello zip, cartelle `lib` e `icone` comprese.
3. Settings > Pages > Deploy from a branch > `main`, cartella `/ (root)` > Save.
4. Apri `https://NOMEUTENTE.github.io/diario/` in Safari.
5. Condividi > Aggiungi alla schermata Home. Usa sempre l'app da quell'icona: Safari e icona hanno diari separati.

## Dati
- Il diario resta solo sul dispositivo, non finisce su GitHub. Se attivi la sincronizzazione, una copia cifrata va nel tuo database Firebase.
- Altro > Esporta crea una copia. Falla ogni tanto.
- Importa: "Unisci" aggiunge quello che manca, "Sostituisci tutto" rimpiazza.

## iPhone e iPad insieme (facoltativo)
1. console.firebase.google.com: crea un progetto nuovo, solo per il diario.
2. Realtime Database > Crea database, in Europa.
3. Scheda Regole: incolla quelle che trovi nell'app (Altro > iPhone e iPad insieme > Come si prepara il database) e pubblica.
4. Scheda Dati: copia l'indirizzo che finisce con firebasedatabase.app.
5. Sul primo dispositivo: Altro > iPhone e iPad insieme > E il primo dispositivo, incollalo e tocca Collega.
6. Tocca "Collega un altro dispositivo" e manda il link. Aperto sull'altro, spiega cosa fare.

I dati sono cifrati sul dispositivo (AES-GCM): nel database non si leggono. Il codice non va mai messo su GitHub. Se due dispositivi cambiano la stessa voce, vale la modifica piu recente.

## Acqua
- Con calorie (da 5 kcal per 100 ml): la bevuta va nel pasto dell'ora e conta anche come acqua. Senza: solo nell'elenco dell'acqua.
- Le bevande registrate nei pasti contano da sole. Gli alcolici non contano per l'obiettivo.
- I bicchieri segnati fino alla 1.6.2 valgono 200 ml l'uno.
- Avviso solo quando si apre l'app: indietro di almeno 300 ml, negli orari scelti; chiuso, torna dopo 2 ore.

## Parte mangiata
- Si imposta mentre si inserisce un alimento, toccandolo nel diario, o per tutto il pasto. Non negli ingredienti delle ricette. Nella voce: `q` frazione, `g0` `l0` `z0` quantità registrata; `g` `l` `z` sono sempre quelle mangiate.
- Copie, pasti salvati e quantità proposte usano la quantità intera.

## File
- `index.html` struttura e stile; `app.js` funzioni; `off.js` Open Food Facts e codici a barre
- `alimenti.js` 1246 alimenti base; `nomi.js` parole comuni della ricerca; `sync.js` sincronizzazione cifrata; `rullo.js` rullo per scegliere i numeri; `piano.js` calcoli dell'obiettivo di peso; `acqua.js` bevande, recipienti e disegni; `versione.js` numero di versione; `sw.js` uso offline
- `lib/` font Figtree (licenza OFL) e zxing-wasm 3.1.9 (licenza MIT)

## A ogni modifica
Alzare il numero in `versione.js` (e qui sopra): senza, i dispositivi non si aggiornano. Non cambiare la chiave `diario-cibo-v1` in `app.js`: contiene il diario.

## Fonti
- Obiettivo acqua: 80% dell'acqua totale EFSA 2010 (2 litri donne, 2,5 uomini)
- Riferimenti di zuccheri, saturi e sale: regolamento UE 1169/2011, allegato XIII; fibre: EFSA 2010
- Obiettivo di peso: Mifflin-St Jeor 1990; livelli di attività EFSA; minimi 1200/1500 kcal dalle linee guida AHA/ACC/TOS 2013; ritmo CDC
- Banca dati svizzera dei valori nutritivi V 7.1 (01.07.2026), USAV, valorinutritivi.ch
- Open Food Facts, licenza ODbL, openfoodfacts.org

## Siti permessi
`index.html` ha una Content-Security-Policy: gira solo codice del repo e si contattano solo Firebase e Open Food Facts. Un sito nuovo va aggiunto in `connect-src`.
