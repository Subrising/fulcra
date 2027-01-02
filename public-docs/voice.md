---
title: Voice
description: Configure local-first ONNX or OpenAI speech models for dictation and hands-free voice mode in Paseo.
nav: Voice
order: 16
category: Features
---

# Voice

Paseo includes built-in voice support for dictating prompts into the composer and holding hands-free voice mode conversations with your coding environment.

Voice is local-first. You can run speech recognition and synthesis completely on your own machine with local ONNX models, or configure OpenAI (or any OpenAI-compatible endpoint) per site. For voice mode reasoning and orchestration, Paseo reuses any agent provider already installed and authenticated on your host.

## How voice works

- **Speech I/O:** dictation speech-to-text (`features.dictation.stt`), voice mode listening (`features.voiceMode.stt`), and voice mode speaking (`features.voiceMode.tts`) each choose `local` or `openai` independently.
- **Local speech runtime:** ONNX models executed on CPU by default.
- **Voice LLM orchestration:** a hidden agent session backed by your configured provider (`features.voiceMode.llm.provider` or `PASEO_VOICE_LLM_PROVIDER`), which accepts any valid configured provider ID on the host.
- **Voice output tool:** agents can also speak responses through the [`speak`](/docs/reference/mcp#speak) MCP tool.

Dictation is enabled by default. Voice mode stays off until you turn it on in **Settings → Host → Voice** or set `features.voiceMode.enabled` to `true`.

## Local speech

Local speech defaults to `parakeet-tdt-0.6b-v2-int8` for speech-to-text and `kokoro-en-v0_19` (`speakerId: 0`) for text-to-speech.

Missing models for enabled features download automatically at daemon startup into `$PASEO_HOME/models/local-speech`. Only missing files are downloaded. Open **Settings → Host → Voice** to inspect each local model's size and language coverage, or to download and delete models manually.
<<<<<<< HEAD

### Names in dictation

The host uses active project, workspace and session titles, lead roles, providers and models to check names. It checks the final transcript locally. Keyboard dictation bypasses this step.

Set `FULCRA_DICTATION_NAMES` in the daemon environment to add English names. Separate names with commas. Use `=` to add spellings that the recognizer often returns.

```sh
FULCRA_DICTATION_NAMES="NovaForge,SilverLake=sylver layk,PixelNest=pixel nast=pixel neist"
```

Unusual spellings can match anywhere in a sentence. The host skips common words and keeps ordinary phrases unless a cue such as “open” confirms a split name.

Tap an underlined name above the draft to restore the original words before editing or sending. The host remembers the rejected pair across sessions. This requires permission to change host settings. The host saves a fingerprint of the pair in `features.dictation.rejectedNamePairs`. Remove that field to reset the list.

**Insert and send** sends the corrected text immediately.
=======
>>>>>>> refs/remotes/upstream/tags/v0.23.2

### Local STT models and language support

| Model ID                    | Languages                                  |
| --------------------------- | ------------------------------------------ |
| `parakeet-tdt-0.6b-v2-int8` | English only (default).                    |
| `parakeet-tdt-0.6b-v3-int8` | 25 European languages, automatic detection |
| `whisper-base`              | 99 languages                               |

The `language` field is passed to speech-to-text sessions for both providers. Local recognizers currently detect the spoken language themselves, so setting `language` does not expand a model's supported languages. Leave `features.dictation.stt.language` unset for automatic detection. When `features.voiceMode.stt.language` is omitted, Paseo uses the dictation language before falling back to `en`.

Default local configuration in `config.json`:

```json
{
  "version": 1,
  "features": {
    "dictation": {
      "stt": { "provider": "local", "model": "parakeet-tdt-0.6b-v2-int8" }
    },
    "voiceMode": {
      "llm": { "provider": "claude", "model": "haiku" },
      "stt": { "provider": "local", "model": "parakeet-tdt-0.6b-v2-int8" },
      "tts": { "provider": "local", "model": "kokoro-en-v0_19", "speakerId": 0 }
    }
  },
  "providers": {
    "local": {
      "modelsDir": "~/.paseo/models/local-speech"
    }
  }
}
```

For multilingual local dictation, select a multilingual model such as `parakeet-tdt-0.6b-v3-int8` or `whisper-base`:

```json
{
  "version": 1,
  "features": {
    "dictation": {
      "stt": { "provider": "local", "model": "parakeet-tdt-0.6b-v3-int8" }
    }
  }
}
```

## OpenAI speech

Set `provider` to `openai` and configure credentials inline at each site that uses it. Dictation, voice mode listening, and voice mode speaking each own their own `apiKey`, `baseUrl`, and `model`:

```json
{
  "version": 1,
  "features": {
    "dictation": {
      "stt": {
        "provider": "openai",
        "apiKey": "sk-...",
<<<<<<< HEAD
        "model": "gpt-4o-mini-transcribe"
=======
        "model": "gpt-transcribe"
>>>>>>> refs/remotes/upstream/tags/v0.23.2
      }
    },
    "voiceMode": {
      "enabled": true,
      "stt": {
        "provider": "openai",
        "apiKey": "sk-...",
        "baseUrl": "https://api.openai.com/v1",
        "model": "gpt-transcribe",
        "language": "en"
      },
      "tts": {
        "provider": "openai",
<<<<<<< HEAD
        "apiKey": "sk-...",
=======
        "baseUrl": "https://your-server/v1",
>>>>>>> refs/remotes/upstream/tags/v0.23.2
        "model": "tts-1",
        "voice": "alloy"
      }
    }
  }
}
```

| Provider | Speech-to-text fields                                           | Text-to-speech fields                 |
| -------- | --------------------------------------------------------------- | ------------------------------------- |
| `local`  | `model`, `language`                                             | `model`, `speakerId`, `speed`         |
| `openai` | `apiKey`, `baseUrl`, `model`, `language`, `confidenceThreshold` | `apiKey`, `baseUrl`, `model`, `voice` |

Fields other than `provider` are optional; omit `model` to use the provider's default. OpenAI `model` and `voice` fields accept custom IDs for OpenAI-compatible servers. Saved API keys are write-only in the app.

<<<<<<< HEAD
A saved inline `apiKey` or `baseUrl` takes precedence over environment variables. Without saved inline values, speech-to-text checks `OPENAI_STT_API_KEY` and `OPENAI_STT_BASE_URL`, text-to-speech checks `OPENAI_TTS_API_KEY` and `OPENAI_TTS_BASE_URL`, and both fall back to `OPENAI_API_KEY` and `OPENAI_BASE_URL`. These credentials apply only to Paseo speech traffic.

Legacy `providers.openai` settings load automatically into OpenAI sites that lack inline values and migrate to the inline shape on the next save. A legacy key with no OpenAI site to receive it is dropped with a warning.

Under the configured OpenAI `baseUrl`, Paseo calls:

- Dictation STT: `/v1/audio/transcriptions`
- Voice mode STT: `/v1/audio/transcriptions`
- Voice mode TTS: `/v1/audio/speech`

## Transcription prompt

With the OpenAI provider (including compatible servers), Paseo sends no transcription prompt by default. Whisper-family models treat `prompt` as transcript context, so instruction text can distort output or bias the detected language. Omitting it does not prevent every hallucination on silence or background noise.

=======
OpenAI discontinued hosted Text-to-Speech (`/v1/audio/speech` on `api.openai.com`) on January 6, 2027. For `features.voiceMode.tts` with `provider: "openai"`, Paseo requires a custom non-OpenAI `baseUrl` (either on the site or through `OPENAI_TTS_BASE_URL` / `OPENAI_BASE_URL`). Existing `config.json` files without a custom `baseUrl` remain readable, and Paseo reports text-to-speech as unavailable until you switch to `local` or set an OpenAI-compatible server URL.

A saved inline `apiKey` or `baseUrl` takes precedence over environment variables. When a saved `baseUrl` points to a custom OpenAI-compatible server (any host other than `api.openai.com`), Paseo uses only that site's saved `apiKey` (never falling back to `OPENAI_STT_API_KEY`, `OPENAI_TTS_API_KEY`, or `OPENAI_API_KEY`), omits `OpenAI-Organization` and `OpenAI-Project`, and allows running without an API key. Without a saved `baseUrl`, speech-to-text checks `OPENAI_STT_BASE_URL`, text-to-speech checks `OPENAI_TTS_BASE_URL`, and both fall back to `OPENAI_BASE_URL`; an env-provided custom URL can use env keys or run without one. For `api.openai.com` speech-to-text, Paseo checks `OPENAI_STT_API_KEY` and falls back to `OPENAI_API_KEY`.

On `api.openai.com`, speech-to-text defaults to `gpt-transcribe` and upgrades retiring model IDs (`whisper-1`, `gpt-4o-transcribe`, `gpt-4o-mini-transcribe`, and dated snapshots) to `gpt-transcribe` at runtime without changing `config.json`. On custom `baseUrl` servers, Paseo keeps the configured `model` unchanged (or defaults to `whisper-1` when omitted). These credentials apply only to Paseo speech traffic.

Legacy `providers.openai` settings load automatically into OpenAI sites that lack inline values and migrate to the inline shape on the next save. A legacy key with no OpenAI site to receive it is dropped with a warning.

Under the configured OpenAI `baseUrl`, Paseo calls:

- Dictation STT: `/v1/audio/transcriptions`
- Voice mode STT: `/v1/audio/transcriptions`
- Voice mode TTS (custom OpenAI-compatible `baseUrl` required): `/v1/audio/speech`

## Transcription prompt

With the OpenAI provider (including compatible servers), Paseo sends no transcription prompt by default. Whisper-family models treat `prompt` as transcript context, so instruction text can distort output or bias the detected language. Omitting it does not prevent every hallucination on silence or background noise.

>>>>>>> refs/remotes/upstream/tags/v0.23.2
To bias OpenAI dictation toward project vocabulary, export `PASEO_DICTATION_TRANSCRIPTION_PROMPT` before starting the daemon from that shell. An empty or whitespace-only value is treated as unset. Local providers ignore this variable, and voice mode never sends a prompt.

```bash
export PASEO_DICTATION_TRANSCRIPTION_PROMPT="Vocabulary: Paseo, TypeScript."
```

## Live reload and environment overrides

Changes to `features.dictation.*` and `features.voiceMode.*` apply live when you save in **Settings → Host → Voice** or run `paseo reload`, unless a deployment environment variable overrides that path. Changing `providers.local.modelsDir` requires `paseo daemon restart`.

`PASEO_VOICE_LLM_PROVIDER` accepts any valid provider ID configured on the host, including built-in and custom providers. For the complete list of speech and voice environment variables, see [Environment variables](/docs/reference/configuration#environment-variables).

## Operational notes

Voice mode can launch and control agent sessions. Treat spoken prompts with the same care as typed agent instructions, especially when referencing working directories or destructive operations.
