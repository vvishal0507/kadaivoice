# KadaiVoice

Hands-free, voice-first Kirana & MSME business co-pilot for Indian shopkeepers. Speak naturally in **Tamil, Hindi, English, Tanglish, or Hinglish** to log cash & credit (*udhar*) sales, auto-deduct inventory, compute GST slabs, and send 1-tap vernacular WhatsApp UPI reminders.

## Quick Start (Docker — Zero API Keys Required)

```bash
docker compose up --build
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

No `.env` file or secret keys are required. KadaiVoice runs 100% end-to-end out of the box using its built-in multilingual code-switched voice parser, Web Speech API, and Web Speech Synthesis. Optionally copy `.env.example` to `.env` and add `GEMINI_API_KEY` for cloud LLM enhancement.

## Try These Voice Commands
- **Tanglish Udhar + Disambiguation:** `"Murugan anna ku rendu kilo Ponni arisi, ara litre nallennai, 340 rupees udhar"`
- **Tamil Payment:** `"Ramesh 500 rupees udhar koduthar"`
- **Hindi Cash Sale:** `"aadha kilo chai patti upi"`
- **Daily Spoken Summary:** `"Innaiku evlo total sale?"`
- **Voice Undo:** `"Undo"` or `"Vendam"`

## Local Development (Without Docker)

```bash
npm install
npm run dev
```