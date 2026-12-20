# Viva

English interview practice from a topic, pasted text, or an uploaded file. The student answers in writing. Read aloud uses browser speech synthesis when available.

## Features

- Upload PDF, DOCX, TXT, Markdown, Jupyter notebooks, JPG or PNG, or type a topic directly.
- Choose Easy, Medium or Hard and 3, 5, 7 or 10 questions.
- Answer one question at a time. The interviewer uses your earlier answers to ask about examples, trade-offs and related concepts.
- Review each answer and its score, see whether you passed and track recent results on the same device.
- Bring your own OpenAI, Gemini, Anthropic, Groq, DeepSeek or OpenRouter key, configure a compatible endpoint or run a local model.

## Quick start on Linux

Use Node.js 22 or newer, Python 3.10+, Poppler (pdftotext) for searchable PDFs, and Tesseract with English data for JPG and PNG. On Debian or Ubuntu install poppler-utils, tesseract-ocr and tesseract-ocr-eng. No Python packages are needed for normal use.

    git clone https://github.com/imdeveshshukla/viva-interview.git
    cd viva-interview
    npm ci
    npm start

Visit http://localhost:3000. PORT overrides 3000. For a scripted preview, select Try a sample interview. For real practice, open API settings, choose a provider, verify the model ID for your account and enter a key. A session of N questions makes N+1 provider calls plus retries. Use a trusted server with HTTPS for remote access.

To try an interview, select **Enter topic or notes**, type “How database indexes work”, choose **Easy** and **3 questions**, then select **Start interview**. After the last answer, select **See results**.

## Architecture

```mermaid
flowchart LR
    A[Browser] -->|Upload| B[Node.js server]
    B -->|File bytes| C[Python extractor]
    C -->|Text| B
    B -->|Editable notes| A
    A -->|Notes and answers| B
    B -->|Chat Completions| D[Hosted provider or llama.cpp]
    D -->|JSON| B
    B -->|Question or feedback| A
    A -->|Result summaries| E[Browser local storage]
```

| Component | Responsibility |
| --- | --- |
| `public/index.html`, `style.css`, `app.js` | Render setup, keep the current transcript in memory, read questions aloud and calculate the final result. |
| `server.mjs` | Serve the UI, list model defaults at `GET /providers`, handle uploads at `POST /extract/:extension` and validate model replies at `POST /interview`. |
| `extract.py` | Read bytes from standard input, parse text or invoke Poppler or Tesseract, and return text through standard output. |
| `test.cjs`, `smoke.mjs` | Test the browser flow with a simulated provider and check real local inference separately. |

The server keeps no interview database. Each request supplies the previous turns. Once the transcript reaches the chosen length, the server requests a review for every answer instead of another question.

## Custom and local providers

For another OpenAI-compatible Chat Completions service configure its trusted server-side base URL, including the version prefix, without a trailing slash.

    CUSTOM_BASE=https://example.org/v1 CUSTOM_MODEL=my-model npm start

For a key-free local setup, download a compatible GGUF model, install llama.cpp and run in separate terminals

    llama-server -m /path/to/model.gguf -c 8192 -t 2 --port 3901 --alias qwen -np 1
    LOCAL_MODEL=qwen npm start

The Local option targets loopback. Keep material short for small models. The model and llama.cpp are separate downloads. For example see [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF). For serious practice choose a stronger instruction-following model.

## Inputs and grading

Up to 10 MiB per file and 50,000 characters per interview. TXT and Markdown use UTF-8. DOCX uses main document paragraphs. IPYNB reads cell sources without executing them. Scanned PDF pages require conversion to images first. OCR accuracy varies, especially with handwriting. Review extracted text under Enter topic or notes. The provider must accommodate the material and transcript in its context window. Shorten long documents if needed.

Each turn includes the source and all completed question-answer pairs. The model assesses factual accuracy (60), completeness (30) and clarity (10). Skips score zero. The integer average rounded down must reach 70 to pass. Feedback is a practice estimate and can be wrong or influenced by submitted text. The offline example uses keyword matching only.

## Data and deployment

The browser keeps credentials in memory. The server forwards them to the chosen provider, with the source and transcript, and does not intentionally persist them. Provider retention policies apply. Browser local storage keeps up to 20 result summaries. Speech synthesis may use online voices. Reloading loses the current interview.

This is a private practice app. Before exposing it publicly, add access controls, TLS, rate limits, isolated file processing and request concurrency limits. Disable request-body logging in proxies. Keep tools patched. Avoid confidential material.

## Tests

Install Chromium and Python packages python-docx, Pillow and reportlab for fixture generation. Set CHROMIUM to the executable if outside /usr/bin/chromium. Run npm test without LOCAL_MODEL. Tests use ports 3800 and 3801 and a simulated provider. Run node smoke.mjs against a running Local configuration for an actual inference check.

## Research and design choices

- [Final Round AI](https://www.finalroundai.com/ai-mock-interview) describes interviews tailored to preparation material with an automatic debrief. Viva uses student notes and a review of each answer.
- [Yoodli](https://www.yoodli.ai/) uses roleplay and structured feedback. Text turns keep the transcript reviewable and work without a microphone.
- [Google](https://ai.google.dev/gemini-api/docs/openai) and [Anthropic](https://docs.anthropic.com/en/api/openai-sdk) describe OpenAI compatibility. Viva uses the shared Chat Completions subset. Model support and quotas vary.
- [OpenAI structured outputs](https://platform.openai.com/docs/guides/structured-outputs) describes schema guarantees. For portability the app uses JSON mode where configured and validates returned fields server-side. Invalid replies can be retried without losing answers.
