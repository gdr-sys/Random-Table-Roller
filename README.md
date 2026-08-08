# Random Table Roller

**Strumento web per creare, gestire e tirare su tabelle randomiche per giochi di ruolo da tavolo.**

Funziona con qualsiasi GDR: Dragonbane, Forbidden Lands, D&D, OSR, Mothership, Mörk Borg — qualsiasi sistema che usi tabelle random.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Nessuna Dipendenza](https://img.shields.io/badge/Dipendenze-zero-brightgreen)

---

## Funzionalità

- **Crea tabelle randomiche** con qualsiasi tipo di dado (d4, d6, d8, d10, d12, d20, d100)
- **Risoluzione automatica dei dadi** — se una entry contiene `1d6+1 banditi`, il tool tira il dado e mostra il risultato finale
- **Tag e ricerca** per organizzare e trovare le tabelle
- **Import/Export** in formato JSON e CSV
- **Template CSV scaricabili** — compilali in Excel o Google Sheets, poi importa
- **Tema chiaro/scuro** con salvataggio preferenza
- **Storico tiri** per tenere traccia dei risultati
- **Scorciatoia tastiera** — premi Spazio per tirare
- **Responsive** — funziona su desktop, tablet e mobile
- **Zero dipendenze** — niente framework, niente librerie, niente build

---

## Come Funziona

### 1. Crea una tabella

Clicca **"✚ Nuova Tabella"**, scegli nome, tipo di dado e tag. Poi aggiungi le entry con i range:

| Range | Risultato |
|-------|-----------|
| 1–3   | Nulla di interessante |
| 4–7   | 1d4 goblin |
| 8–12  | 1d6+1 banditi armati |
| 13–16 | Un mercante con 1d4 muli |
| 17–19 | 1d2 orsi inferociti |
| 20    | Un giovane drago (buona fortuna!) |

### 2. Tira il dado

Clicca **🎲 Tira** (o premi **Spazio**).

### 3. Il tool risolve tutto

> Esce **9** → entry "1d6+1 banditi armati" → tira 1d6+1 → **"5 banditi armati"**

Il risultato mostra:
- Il numero del dado (grande, in evidenza)
- Il testo originale della entry
- Il testo risolto con i dadi calcolati (in verde)
- Il dettaglio di ogni singolo tiro

---

## Template CSV

Non vuoi creare le tabelle a mano? Scarica un **template CSV**:

1. Clicca **"📥 Template"** nell'header o nel welcome screen
2. Scegli un template:
   - **📄 Vuoto** — struttura base da compilare
   - **📋 Con esempio** — tabella completa come riferimento
   - **📚 Multi-tabella** — più tabelle in un file
3. Aprilo in **Excel** o **Google Sheets**
4. Compila i tuoi dati
5. Salva come CSV
6. Clicca **"↓ Importa"** e carica il file

### Formato CSV

```csv
name,Incontri nella Foresta
dice,d20
tags,Fantasy;Incontri
---
1,3,Nulla di interessante
4,7,1d4 goblin
8,12,1d6+1 banditi armati
13,16,Un mercante con 1d4 muli
17,19,1d2 orsi inferociti
20,20,Un giovane drago (buona fortuna!)
```

Per più tabelle nello stesso file, separale con `===` su una riga a sé.

---

## Export

Esporta le tue tabelle in **JSON** o **CSV**:

- **Esporta Tutto** — tutte le tabelle in un file
- **Esporta** (dalla vista tabella) — singola tabella

Puoi copiare negli appunti o scaricare come file.

---

## Temi

Due temi disponibili: **scuro** (default) e **chiaro**.

Clicca l'icona ☀️/🌙 nell'header per cambiare. La preferenza viene salvata automaticamente.

---

## Scorciatoie Tastiera

| Tasto | Azione |
|-------|--------|
| `Spazio` | Tira il dado (quando si visualizza una tabella) |
| `Esc` | Chiudi modal |

---

## Struttura Progetto

```
random-table-roller/
├── index.html          # Shell HTML principale
├── css/
│   └── style.css       # Stili, temi, responsive
├── js/
│   ├── diceParser.js   # Parsing e tiro espressioni dado
│   ├── tableManager.js # CRUD tabelle, validazione, localStorage
│   ├── importer.js     # Import da JSON e CSV
│   └── app.js          # Controller UI, eventi, rendering
└── README.md           # Questo file
```

---

## Stack Tecnico

| | |
|---|---|
| **Linguaggi** | HTML5, CSS3, JavaScript vanilla |
| **Moduli** | ES Modules nativi (`type="module"`) |
| **Stili** | CSS custom properties per theming |
| **Dati** | `localStorage` (tutto resta nel browser) |
| **Framework** | Nessuno |
| **Dipendenze** | Zero |
| **Build step** | Nessuno |

---

## Dove Finiscono i Dati?

Tutto viene salvato nel **localStorage del browser**. I dati:

- ✅ Restano quando chiudi e riapri il browser
- ✅ Non vengono inviati a nessun server
- ⚠️ Si perdono se cancelli i dati del browser
- 💡 Usa **Esporta** per fare backup regolari

---

## Possibili Sviluppi Futuri

- Tabelle collegate (una entry rimanda a un'altra tabella)
- Tiro batch (tira N volte e mostra tutti i risultati)
- Supporto dado d66 (stile Dragonbane / Year Zero Engine)
- Persistenza storico tiri
- Condivisione tabelle via URL
- PWA per uso offline

---

## Licenza

MIT — usalo come vuoi, modificalo, redistribuiscilo.
