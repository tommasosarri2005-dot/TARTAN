# Tartan

App per preparare la mezza maratona, del gruppo STORMO (con IRON e YOLK): test iniziali, piano settimana per
settimana, schede dettagliate, forza, piano gara, lettura dei file Garmin e commenti sulle corse.

**App:** https://tommasosarri2005-dot.github.io/TARTAN/

## Cosa fa il coach

- **Come stai oggi:** sonno, gambe, testa, meteo, fondo, tempo a disposizione e altro. La seduta si
  accorcia, si alleggerisce o si ferma, e dice perché.
- **Dolori e malanni:** dice se fermarti, quando sentire un medico e come rientrare a gradini.
- **Imprevisti:** giorni in cui non puoi correre, gare di prova, sedute saltate o fatte in un altro
  giorno.
- **In ogni scheda:** cose da sapere prima di uscire, “se succede…”, quando è andata bene e cosa
  fare dopo.
- **Dopo la corsa:** un commento che confronta l’uscita con la seduta e con le corse precedenti.
- **Chiedi al coach:** quasi 180 domande frequenti con la loro risposta.
- **Il punto:** “Questa settimana conta”, il bilancio della settimana e il diario delle modifiche.

Il coach è fatto di regole scritte, non di intelligenza artificiale: funziona senza rete e a parità
di dati risponde sempre allo stesso modo.

## Metterla sul telefono (iPhone)

1. Apri l’indirizzo in Safari.
2. Tocca Condividi → **Aggiungi alla schermata Home**.
3. Apri Tartan dall’icona e **solo allora** inserisci i tuoi dati: Safari e l’icona tengono memorie
   separate.

## Garmin

Le corse entrano con un file (`.FIT`, `.GPX`, `.TCX`, `.ZIP` o `.CSV`) scaricato da
connect.garmin.com. La guida è dentro l’app: Impostazioni → Collega il Garmin. La sincronizzazione
automatica non c’è ancora.

## Dati

Restano sul telefono, non vengono inviati a nessuno. Ogni tanto salva un backup dalle impostazioni.

## Avvertenza

Sono indicazioni generali di allenamento, non un parere medico. Con sintomi, dubbi sulla salute o
dolore che non passa, parlane con un medico.

## Per chi ci lavora

Nessuna compilazione: sono file statici.

```
npm install
npm start        # apre un server locale
npm test
npm run lint
```

A ogni pubblicazione va aumentata la versione in `sw.js` e `js/config.js`.
