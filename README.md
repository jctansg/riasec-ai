# RIASEC AI

A Holland (RIASEC) career adviser — answer 48 quick questions, get your personality code and AI-powered career recommendations, then chat with an AI career adviser.

**Live:** https://jctansg.github.io/riasec-ai/

## Features
- 48-question RIASEC questionnaire covering Realistic, Investigative, Artistic, Social, Enterprising and Conventional
- Visual Holland-code result with per-dimension bars and career suggestions for each trait
- AI-generated career recommendations based on your code
- Follow-up chat with an AI career adviser grounded in your results
- Progress tracking through the questionnaire; retake anytime
- Streaming replies with a stop button; dark/light theme
- Installable PWA with offline cache
- 12 languages: English, 中文, हिन्दी, Español, Français, Bahasa Indonesia, Português, Русский, العربية, 日本語, 한국어, Tiếng Việt

## Languages
English, 中文, हिन्दी, Español, Français, Bahasa Indonesia, Português, Русский, العربية, 日本語, 한국어, Tiếng Việt — pick a language in the topbar.

## AI configuration (BYOK)
- OpenAI-compatible chat-completions endpoint; enter base URL, API key and model in AI settings
- Key stays in this browser's localStorage (`riasec-ai.v1`); requests go only to your endpoint
- The questionnaire and code calculation run entirely locally — the AI is only used for recommendations and the adviser chat

## Run locally
Any static server from the repo root or this folder:
```bash
python3 -m http.server 8000
# → http://localhost:8000/riasec-ai/index.html
```

## Structure
```
riasec-ai/
├── index.html … vn.html   # one page per language
├── style.css              # all styles
├── app.js                 # application logic (ES module)
├── i18n.js                # dictionaries + t()/applyStaticI18n()
├── sw.js                  # service worker (PWA offline cache)
├── manifest.webmanifest   # PWA manifest
└── icon.svg / og-image.png
```

## License
MIT
