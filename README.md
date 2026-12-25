# Olivia Tutorials

A 3D learning site for first-year science: MTH 101, CHM 101 and PHY 101. It has live one-to-one classes, 32 illustrated lessons, 11 interactive 3D labs, exams, and an AI study assistant.

No build step and no framework. The `index.html` in this folder is the whole app.

## What is inside

| Part | What it does |
|---|---|
| Lessons | 32 lessons with 66 figures, 32 PDFs and 256 checked questions, on a 3D star map |
| Class | Video, voice and screen share, a shared whiteboard, notes and 3D labs that follow the tutor, captions, polls, recording and replays |
| Practice | Adaptive training, timed exams, flashcards with spaced repetition |
| Studio | AI chat, question and flashcard maker (topic, PDF or photo), worked examples, handwriting marking and more |
| Labs | Orbitals, molecular shapes, crystals, gas laws, titration, vectors, projectiles, gyroscope, orbits, complex roots, sine and cosine |
| Progress | On-device learning model (Bayesian knowledge tracing), predicted exam score, day-by-day exam plan, grade planner |

## Start a class

1. Open the site, press **Link a class**, then **I am the tutor**.
2. Send the invite link privately. The other device opens it once and stays linked.
3. Set the timetable on **Today**, then open the class.

Work is saved on each device and syncs directly between the two whenever both are online. To find each other, the devices send short messages through four free public servers (PeerJS, EMQX, HiveMQ and Mosquitto) at once, encrypted with the class key. Any one of them is enough. Keep the invite link private: anyone who has it can join.

## Turn on the AI

**Quick way (GitHub Pages or anywhere):** Studio, AI settings, paste a key from Google Gemini, OpenAI, Anthropic, Groq or OpenRouter. It stays in that browser.

**Better way (Vercel):** import this repository at vercel.com/new and add these environment variables, so the key stays on the server:

- `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`)
- `CLASS_CODE`: any private word. Tutor and student type it once in AI settings. The AI stays off without it, so strangers cannot spend your quota.
- `AI_MODEL` (optional): a model name, if you do not want the automatic choice.

**Never commit a key to this repository.**

## Sync when only one person is online (optional, Vercel)

Connect an Upstash Redis store to the Vercel project. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`, and the site starts keeping an encrypted copy there. The server never sees the class key or readable notes. Recordings are not copied; they go directly between devices.

## Good to know

- Some mobile networks block direct calls. Add a TURN relay under Class link, or put a Google Meet link in the timetable as backup.
- Captions and recording work best in Chrome or Edge on a computer.
- AI answers can be wrong. The lesson notes and the calculated questions do not use AI at run time.

## Licences

Three.js, KaTeX, marked and PDF.js, DOMPurify, and the Unbounded and Onest fonts (SIL OFL) are included in `vendor/` under their own licences. Linked textbooks, slides and videos belong to their owners.

## Changing the site

After editing a file in `js/` or `css/`, raise the `?v=` number in `index.html` (and in the import at the top of `js/ai.js`) and the version in `sw.js`, so browsers fetch the new files at once.
