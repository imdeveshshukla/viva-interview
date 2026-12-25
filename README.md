# Viva

English interview practice from a topic, pasted text, or an uploaded file. Viva speaks one question at a time, listens for an English answer and uses the transcript to choose the next question. You can also practice by typing.

## Features

- Upload PDF, DOCX, TXT, Markdown, Jupyter notebooks, JPG or PNG, or type a topic directly.
- Choose Easy, Medium or Hard and 3, 5, 7 or 10 questions.
- Answer one question at a time. The interviewer uses your earlier answers to ask about examples, trade-offs and related concepts.
- Review each answer and its score, see whether you passed and track recent results on the same device.
- Bring your own OpenAI, Gemini, Anthropic, Groq, DeepSeek or OpenRouter key, configure a compatible endpoint or run a local model.

## Quick start on Windows, macOS and Linux

Use Node.js 24 LTS with npm. Extract the ZIP into a new folder and open a terminal there, alongside `package.json`. On Windows use PowerShell or Command Prompt.

    npm ci
    npm start

If PowerShell blocks npm scripts, use `npm.cmd ci` and `npm.cmd start`. No Python or separate OCR tools are needed to run the app.

The voice ZIP includes the English recognition model. A source-only checkout downloads it once at startup using Node and the system tar program. If this fails, check network access to alphacephei.com and restart. Model source: [Vosk small English US 0.15](https://alphacephei.com/vosk/models), distributed unchanged inside a repacked archive under [Apache 2.0](VOSK-LICENSE.txt).

Visit http://localhost:3000. PORT overrides 3000. For a scripted preview, select Try a sample interview. For real practice, open API settings, choose a provider, verify the model ID for your account and enter a key. A session of N questions usually makes N+1 provider calls. Viva may request one replacement per invalid or repeated question from hosted providers, which can incur additional charges. Local models may get two retries with a focused excerpt. Use a trusted server with HTTPS for remote access.

To try an interview, select **Enter topic or notes**, type “How database indexes work”, choose **Easy** and **3 questions**, then select **Start interview**. Leave **Voice conversation** checked and allow the microphone. Use a recent Chrome or Edge browser on localhost or HTTPS.

1. Listen to the question. Your mic is muted during playback.
2. Start speaking when **Listening** appears. The first turn can take longer while the speech model initializes.
3. When the recognizer finishes a phrase, a pause of about three seconds sends your response. Silence alone never advances an unanswered question. Keep speaking to extend the answer.
4. Use **Pause** to edit a misheard word. Select **Resume mic** to add more speech, **Send answer** to submit immediately or **Replay** to hear the question again.
5. After the last response, the results appear automatically. If microphone access is denied, allow it and resume or type in the transcript field.

Recognition works best with a headset in a quiet space. Accents, background noise and technical terms may affect accuracy. A long pause can end a turn early.

## Practice with Ollama on your computer

1. Install [Ollama](https://ollama.com/download) and launch it on the same computer as the Viva Node server.
2. Open PowerShell or a terminal and download an instruction-following model once.

   ```sh
   ollama pull qwen2.5:3b
   ollama list
   ```

3. Start Viva with `npm start`. Open http://localhost:3000 and select **Use Ollama on this computer**. Select an installed chat model and **Use for this session**. No cloud key is required.
4. Upload your document and start an interview. Keep Ollama running through grading. For better instruction following, try a larger model if your hardware supports it.

If the list is empty, run `ollama list` and click **Refresh models**. If Ollama is stopped, launch its desktop app or run `ollama serve`. Viva uses the default loopback port 11434 and excludes models marked as cloud. A hosted Viva server cannot see Ollama on a visitor's laptop. For fully local inference, keep Viva local, select a downloaded model, and use a local system speech voice. No automatic fallback sends your interview to a hosted model.

## How document interviews work

Viva divides the extracted file into numbered passages. The opening varies between sessions. After each answer the browser ranks passages by distinctive terms in the answer and previous question, retains the previous source and offers new material. The model decides whether to clarify, probe a claim or move on. Skipping favors unused passages. Short typed topics allow general subject knowledge. The scripted sample remains fixed.

Question checks reject repeated wording and require a shared term with a supplied passage for document interviews. Expand **Study material** beneath each reviewed answer to inspect that passage. Passage numbers refer to extracted text, not PDF pages. Keyword matches are a relevance check and can miss paraphrases or allow factual mistakes. Recheck feedback against the original, especially with smaller models.

## Architecture

```mermaid
flowchart LR
    F[File or typed notes] --> A[Browser]
    M[Microphone] --> V[Vosk in browser]
    V -->|Transcript| A
    A -->|Excerpts and previous turns| B[Node.js]
    B -->|Chat Completions| D[Hosted model, Ollama or llama.cpp]
    D -->|JSON| B
    B -->|Question or review| A
    A -->|Question| S[Browser voice or server speech fallback]
    A -->|Result summaries| E[Browser local storage]
```

| Component | Responsibility |
| --- | --- |
| `public/app.js` | Manage the interview, transcript and results. |
| `public/material.js` | Read documents locally with PDF.js, Tesseract.js, browser streams and fflate. Select relevant passages. |
| `public/voice.js`, `public/microphone.js` | Run speaker and microphone turns, audio processing, local transcription and silence detection. |
| `server.mjs` | Serve the UI and model files, list providers at `GET /providers` and validate replies at `POST /interview`. |
| `speech.cjs` | Generate WAV playback via meSpeak in a separate process at `POST /speak` if an English browser voice is unavailable. |
| `setup.mjs` | Download and verify missing speech model data before startup. |

The server keeps no interview database. Each request supplies the previous turns. Once the transcript reaches the chosen length, the server requests a review for every answer instead of another question.

## Custom and local providers

For another OpenAI-compatible Chat Completions service configure its trusted server-side base URL, including the version prefix, without a trailing slash.

    CUSTOM_BASE=https://example.org/v1 CUSTOM_MODEL=my-model npm start

For a key-free local setup, download a compatible GGUF model, install llama.cpp and run in separate terminals

    llama-server -m /path/to/model.gguf -c 8192 -t 2 --port 3901 --alias qwen -np 1
    LOCAL_MODEL=qwen npm start

The Local option targets loopback. Keep material short for small models. The model and llama.cpp are separate downloads. For example see [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF). For serious practice choose a stronger instruction-following model.

## Inputs and grading

There is no fixed file-size rejection. Files stay in the browser. Text streams in chunks and PDF pages load individually. Pages without embedded text and browser-decodable images use English OCR. Large images are processed in tiles after decoding. OCR may miss handwriting, complex layouts and embedded pictures on pages with text. Password-protected or damaged files may fail. DOCX and IPYNB require memory to open the whole document. Notebook cells are never executed.

Device memory, browser decoding limits and model context still apply. Very large inputs are sampled at increasing intervals after 7.2 million characters. The preview indicates sampling. Question requests use up to five passages of about 850 characters each. Grading includes each referenced passage. Some details may be omitted. Use a focused chapter to target a particular topic.

Each turn includes selected source material and all completed question-answer pairs. The model assesses factual accuracy (60), completeness (30) and clarity (10). Skips score zero. The integer average rounded down must reach 70 to pass. Feedback is a practice estimate and can be wrong or influenced by submitted text. The offline example uses keyword matching only.

## Data and deployment

Microphone audio is processed locally by Vosk. Only the transcript and study excerpts go to the interview model. The browser keeps credentials in memory. The server forwards them to the chosen provider, with the source and transcript, and does not intentionally persist them. Provider retention policies apply. Browser local storage keeps up to 20 result summaries. Speech synthesis may use online voices. Reloading loses the current interview.

This is a private practice app. Before exposing it publicly, add access controls, TLS, rate limits, isolated file processing and request concurrency limits. Disable request-body logging in proxies. Keep tools patched. Avoid confidential material.

## Tests

Install Chromium and Python packages python-docx, Pillow and reportlab for fixture generation. Set CHROMIUM to the executable if outside /usr/bin/chromium. Run npm test without LOCAL_MODEL. Tests use ports 3800 and 3801 and a simulated provider. Run node smoke.mjs against a running Local configuration for an actual inference check.

With the app running on port 3000, use `npm run test:voice` for the scripted voice test. Use `LIVE=1 npm run test:voice` with the Local provider enabled to exercise a real model. The voice test uses Chromium and FFmpeg with the flite filter to generate simulated microphone input. Alternatively set WAV to a 48 kHz speech WAV with several seconds of trailing silence.

Use `npm run test:ollama` against a running Viva server on port 3000 and an installed Ollama model. This exercises the model picker, a real file upload, follow-ups and cited reviews without cloud credentials. Set OLLAMA_TEST_MODEL to choose a specific installed model.

## Research and design choices

- [Final Round AI](https://www.finalroundai.com/ai-mock-interview) describes interviews tailored to preparation material with an automatic debrief. Viva uses student notes and a review of each answer.
- [Yoodli](https://www.yoodli.ai/) uses roleplay and structured feedback. Editable transcripts allow correction of speech recognition mistakes.
- [Google](https://ai.google.dev/gemini-api/docs/openai) and [Anthropic](https://docs.anthropic.com/en/api/openai-sdk) describe OpenAI compatibility. Viva uses the shared Chat Completions subset. Model support and quotas vary.
- [OpenAI structured outputs](https://platform.openai.com/docs/guides/structured-outputs) describes schema guarantees. For portability the app uses JSON mode where configured and validates returned fields server-side. Invalid replies can be retried without losing answers.
