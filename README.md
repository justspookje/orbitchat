# 💬 chatapp — Railway Deploy

## 🚀 Deploy in 5 minuten

### Stap 1: GitHub repo aanmaken
1. Ga naar [github.com](https://github.com) → New repository
2. Naam: `chatapp` → Create repository
3. Upload alle bestanden uit deze zip naar de repo

Of via terminal:
```bash
git init
git add .
git commit -m "chatapp init"
git remote add origin https://github.com/JOUW_USERNAME/chatapp.git
git push -u origin main
```

### Stap 2: Deploy op Railway
1. Ga naar [railway.app](https://railway.app) en log in met GitHub
2. Klik **"New Project"** → **"Deploy from GitHub repo"**
3. Selecteer je `chatapp` repo
4. Railway detecteert automatisch de config

### Stap 3: Environment variabelen instellen
In Railway → je project → **Variables** tab, voeg toe:
```
JWT_SECRET = kies-een-lang-geheim-wachtwoord-hier
```
*(zonder dit werkt het ook, maar niet veilig voor productie)*

### Stap 4: Klaar! 🎉
Railway geeft je een URL zoals:
```
https://chatapp-production-xxxx.up.railway.app
```

Die URL werkt direct op:
- 🌐 **Browser** — gewoon openen
- 📱 **Android** — Chrome → "Toevoegen aan startscherm"
- 🖥️ **Desktop (Electron)** — zet de URL in `electron/main.js`

---

## 📌 Belangrijk: Database

Railway gebruikt `/tmp/chat.db` — dit is **tijdelijk** en wordt gewist bij herstart.

Voor **permanente opslag**:
1. Railway → je project → **"Add Service"** → **"Volume"**
2. Mount path: `/data`
3. Voeg variabele toe: `DB_PATH=/data/chat.db`

---

## 🔧 Lokaal testen voor deploy

```bash
npm install
npm run build   # bouwt de React app
npm start       # start de server op poort 3001
```

Open dan `http://localhost:3001`
