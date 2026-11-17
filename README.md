# Folio

Folio is a private wallet for the papers you actually get asked for: Aadhaar, PAN, passport, licences, addresses, and the logins that sit beside them. It holds records for you, your family, and friends, and it is built to be opened quickly.

It is a personal organizer. It does not verify documents with any government office, and it is not an official identity card.

## What it keeps

- People: you, family, and friends
- Document cards, with optional photo scans and expiry dates
- Several addresses per person
- Portal logins
- An emergency card with blood group, allergies, and a contact
- A passphrase-sealed share you can send, with its own password and an expiry
- An encrypted backup file

## How the lock works

The passphrase never leaves the browser. Folio derives a key with PBKDF2-SHA-256 and seals the wallet with AES-GCM before saving it. The server stores only the sealed text, a salt, and an optional hint. The hint is not sealed, so keep it vague.

There is no reset. If the passphrase is forgotten, the wallet cannot be opened. Download a backup while you still know it.

## Run it locally

```bash
npm install
npm run dev
```

Open the app on port 3847. The first screen is a practice household with made-up numbers. Choose **Create my wallet** to seal an empty wallet of your own.

Local runs keep the sealed wallet in memory for the life of the dev server. A published Folio keeps it in its own database, still sealed, and separate for each signed-in person. Preview and live copies do not share a wallet.

```bash
npm test
npm run lint
```
