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

1. Tutor: open the site, press **Link a class**, then **I am the tutor**. Send the link to the student.
2. Student: open the link. It leads to the waiting room, and the tutor hears a chime.
3. Both: turn on the microphone and camera. Tutor: choose the lesson and press **Start class**. Student: press **Join class**.

The same link works for every class. **New link** replaces it and switches the old one off.

Work is saved on each device and syncs directly between the two whenever both are online. To find each other, the devices send short messages through four free public servers (PeerJS, EMQX, HiveMQ and Mosquitto) at once, encrypted with the class key. Any one of them is enough. Presence, chat, the board, notes and pictures also travel that way, encrypted, until the direct link is up. Keep the invite link private: anyone who has it can join.

## The AI (Nova)

Nova works as soon as the site opens. No key is needed.

1. **On the device (`js/nova.js`)**: searches the 32 lessons, solves problems with steps (balancing, moles, pH, gas law, equations, complex roots, sequences, motion and more), draws graphs and diagrams, runs quizzes, and makes questions and cards. Works offline.
2. **Free online model**: answers anything else and makes illustrations through the public Pollinations service. Its limits: one reply and one picture every 45 seconds, about 100 replies a day per internet connection, no uptime promise. Questions leave the device, so do not type private details. Class transcripts are never sent there.
3. **Chrome's built-in AI**: offered in AI settings on computers that support it. Free and private.
4. **Your own key** (Google Gemini, OpenAI, Anthropic, Groq, OpenRouter): paste it in Studio, AI settings. No waiting, longer answers, and photo reading. It stays in that browser.

**Better way (Vercel):** import this repository at vercel.com/new and add these environment variables, so the key stays on the server:

- `GEMINI_API_KEY` (or `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`)
- `CLASS_CODE`: any private word. Tutor and student type it once in AI settings. The AI stays off without it, so strangers cannot spend your quota.
- `AI_MODEL` (optional): a model name, if you do not want the automatic choice.

**Never commit a key to this repository.**

## Sync when only one person is online (optional, Vercel)

Connect an Upstash Redis store to the Vercel project. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`, and the site starts keeping an encrypted copy there. The server never sees the class key or readable notes. Recordings are not copied; they go directly between devices.

## Good to know

- Some mobile networks block direct calls. The site then tries Open Relay's public TURN server, or your own under Class link. **Backup video** in the classroom opens a MiroTalk room inside the page, which uses MiroTalk's servers.
- Captions and recording work best in Chrome or Edge on a computer.
- AI answers can be wrong. The lesson notes, the step-by-step solvers and the calculated questions do not use a language model.

## Licences

Three.js, KaTeX, marked and PDF.js, DOMPurify, and the Unbounded and Onest fonts (SIL OFL) are included in `vendor/` under their own licences. Linked textbooks, slides and videos belong to their owners.

## Changing the site

After editing a file in `js/` or `css/`, raise the `?v=` number in `index.html` (and in the import at the top of `js/ai.js`) and the version in `sw.js`, so browsers fetch the new files at once.
