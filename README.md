# Olivia Tutorials

I tutor a first-year student called Olivia in maths, chemistry and physics. Our classes were going to be spread over a video call, a notes folder, a chat and a pile of PDFs, so I put all of it on one site.

**[Open the site](https://adeshina-abdulrokeeb.github.io/olivia-tutorials/)** ([spare address](https://olivia-tutorials.netlify.app)). No sign-up. The lessons, labs and practice are open to anyone.

![Home page](docs/home.jpg)

## What's on it

**Lessons.** 32 of them, covering MTH 101, CHM 101 and PHY 101, with 66 figures, a PDF for each one and 256 written questions. They sit on a 3D star map, and a star gets brighter as you master the lesson.

**Live classes.** Video, voice, screen sharing and a whiteboard we can both draw on. When I change the page or turn a 3D model, it changes on her screen too. Classes can be recorded and replayed.

**3D labs.** Eleven of them. Orbitals drawn from the real wave function, molecular shapes, crystals, gases, titration, vectors, projectiles, a gyroscope, orbits, complex roots, and sine and cosine. Some topics only make sense once you can turn them around.

**Practice.** Timed exams, flashcards, and training that keeps picking the topic you're weakest on.

**Nova, the study assistant.** Ask it a question, or give it a PDF and get a quiz back. It solves problems step by step and draws graphs and diagrams.

| | |
|---|---|
| ![Star map of lessons](docs/lessons.jpg) | ![Hydrogen orbitals lab](docs/lab.jpg) |
| ![Studio](docs/studio.jpg) | ![Practice](docs/practice.jpg) |

## Running a class

1. As the tutor, press **Link a class**, then **I am the tutor**, and send the link to your student.
2. The student opens it and lands in a waiting room. You hear a chime.
3. Both of you turn on your mic and camera.
4. Pick the lesson and press **Start class**. The student presses **Join class**.

One link works for every class. **New link** replaces it and switches the old one off. Keep it private, because anyone who has it can walk in.

If a network blocks the video, chat and the board carry on, and **Backup video** opens a second call inside the page.

## How it works

It's plain HTML, CSS and JavaScript, with Three.js for the 3D. I kept it free of frameworks and build steps so it can live on GitHub Pages at no cost.

- **Classes** connect the two devices directly over WebRTC. They find each other through four free public servers (PeerJS, EMQX, HiveMQ and Mosquitto), and any one is enough. Those messages are encrypted with a key that only exists in the class link. If a direct connection fails, it tries Open Relay's public TURN server. Backup video runs on MiroTalk.
- **Saved work** stays in the browser and syncs when both people are online. There's no database, so save a backup file now and then (class button at the top right, **More options**). **Start fresh**, on the tutor's Today page, clears the history on both devices and keeps the class link and settings.
- **Progress** uses Bayesian knowledge tracing to estimate what you know and predict an exam score.
- **Nova** has two halves. The solvers, graphs and quizzes run on your device and work offline. Anything else goes to an AI model.

| Folder | What's in it |
|---|---|
| `js/` | The app. `net.js` connects classes, `classroom.js` is the class itself, `nova.js` is the on-device assistant, `brain.js` tracks progress, `labs3d.js` has the labs |
| `data/`, `figs/`, `pdf/` | Lessons, diagrams and printable notes |
| `api/` | Optional server functions for Vercel |
| `vendor/` | Libraries and fonts |

## Running your own copy

Fork it and turn on GitHub Pages for the `main` branch. To run it locally:

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

After changing anything in `js/` or `css/`, raise the `?v=` number in `index.html` and at the top of `js/ai.js`, and the version in `sw.js`. Otherwise browsers may hold on to the old files.

### Choosing the AI

Without a key, Nova uses the free Pollinations service. It's slow, it has daily limits, and questions leave your device, so don't type anything private. For better answers, add your own Gemini, OpenAI, Anthropic, Groq or OpenRouter key under **Studio**, AI settings. It's kept in that browser, and a tutor can choose to share it with their student's devices.

To keep the key on a server instead, import the repo into Vercel and set:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Or `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` |
| `CLASS_CODE` | A private word you both type once. The server AI stays off without it |
| `AI_MODEL` | Optional. Picks a specific model |

Connecting an Upstash Redis store there also keeps an encrypted copy of saved work, so the two of you can sync without being online together.

**Never commit a key to the repo.**

## Known limits

- The AI gets things wrong sometimes. Check it against the notes, which don't depend on it.
- Captions and recording work best in Chrome or Edge on a computer.
- The free servers behind classes make no uptime promises. Test the call before a class that matters.

## Credits

Three.js, KaTeX, marked, DOMPurify, PDF.js, and the Unbounded and Onest fonts, each under its own licence in `vendor/`. Linked books, slides and videos belong to their owners.

Adeshina AbdulRokeeb
