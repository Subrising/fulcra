import type pino from "pino";

import type { StreamingTranscriptionSession } from "../../speech-provider.js";
import type { TurnDetectionSession } from "../../turn-detection-provider.js";
import { getLocalSpeechModelDir, type LocalSttModelId, type LocalTtsModelId } from "./models.js";
import { getLocalSttEngine, getLocalTtsEngine } from "./sherpa/model-catalog.js";
import { SherpaOfflineRecognizerEngine } from "./sherpa/sherpa-offline-recognizer.js";
import type { SherpaOnnxNodeModule } from "./sherpa/sherpa-onnx-node-loader.js";
import { SherpaOnnxTTS } from "./sherpa/sherpa-tts.js";
import { SherpaOnnxParakeetSTT } from "./sherpa/sherpa-parakeet-stt.js";
import {
  ensureSileroVadModel,
  SherpaSileroTurnDetectionProvider,
} from "./sherpa/silero-vad-provider.js";
import { SileroSpeechSpanDetector, type SpeechSpanDetector } from "./sherpa/silero-speech-spans.js";
import { bufferToWorkerBytes, workerBytesToBuffer } from "./worker-bytes.js";
import { hasExternalWeights, WorkerModelsDirScope } from "./worker-paths.js";
import type {
  LocalSpeechWorkerConfig,
  LocalSpeechWorkerRequest,
  LocalSpeechWorkerToParentMessage,
} from "./worker-protocol.js";

type LocalSttEngine = SherpaOfflineRecognizerEngine;

type LocalSpeechWorkerSessionRequest = Extract<
  LocalSpeechWorkerRequest,
  {
    type:
      | "session.append"
      | "session.commit"
      | "session.clear"
      | "session.flush"
      | "session.reset"
      | "session.close";
  }
>;

export interface LocalSpeechWorkerRuntimeOptions {
  logger: pino.Logger;
  sendToParent: (message: LocalSpeechWorkerToParentMessage) => void;
  loadNative?: () => SherpaOnnxNodeModule;
  fileExists?: (filePath: string) => boolean;
  mkdirSync?: (target: string, options: { recursive: boolean }) => void;
  chdir?: (target: string) => void;
  ensureVadModel?: (modelsDir: string, logger: pino.Logger) => Promise<string>;
}

function sttModelId(
  config: LocalSpeechWorkerConfig,
  model: "voice" | "dictation",
): LocalSttModelId {
  return (model === "voice" ? config.voiceSttModel : config.dictationSttModel) as LocalSttModelId;
}

function ttsModelId(config: LocalSpeechWorkerConfig): LocalTtsModelId {
  return config.voiceTtsModel as LocalTtsModelId;
}

function sttEngineKey(modelsDir: string, modelId: LocalSttModelId): string {
  return `${modelsDir}:${modelId}`;
}

function ttsKey(modelsDir: string, config: LocalSpeechWorkerConfig): string {
  return [
    modelsDir,
    config.voiceTtsModel,
    config.voiceTtsSpeakerId ?? 0,
    config.voiceTtsSpeed ?? 1,
  ].join(":");
}

export class LocalSpeechWorkerRuntime {
  private readonly logger: pino.Logger;
  private readonly sendToParent: (message: LocalSpeechWorkerToParentMessage) => void;
  private readonly loadNative?: () => SherpaOnnxNodeModule;
  private readonly fileExists?: (filePath: string) => boolean;
  private readonly ensureVadModel: (modelsDir: string, logger: pino.Logger) => Promise<string>;
  private readonly workerPaths: WorkerModelsDirScope;

  private readonly sttEngines = new Map<string, LocalSttEngine>();
  private readonly sttProviders = new Map<string, SherpaOnnxParakeetSTT>();
  private readonly ttsProviders = new Map<string, SherpaOnnxTTS>();
  private readonly speechSpanDetectors = new Map<string, Promise<SpeechSpanDetector>>();
  private readonly sessions = new Map<
    string,
    StreamingTranscriptionSession | TurnDetectionSession
  >();
  private readonly unsubscribeBySessionId = new Map<string, Array<() => void>>();

  constructor(options: LocalSpeechWorkerRuntimeOptions) {
    this.logger = options.logger;
    this.sendToParent = options.sendToParent;
    this.loadNative = options.loadNative;
    this.fileExists = options.fileExists;
    this.ensureVadModel = options.ensureVadModel ?? ensureSileroVadModel;
    this.workerPaths = new WorkerModelsDirScope({
      mkdirSync: options.mkdirSync,
      chdir: options.chdir,
    });
  }

  async handleMessage(message: LocalSpeechWorkerRequest): Promise<void> {
    try {
      await this.handleRequest(message);
    } catch (error: unknown) {
      this.sendToParent({
        type: "response",
        requestId: message.requestId,
        ok: false,
        error: error instanceof Error ? error.message : "Local speech worker request failed",
      });
    }
  }

  async handleRequest(message: LocalSpeechWorkerRequest): Promise<void> {
    if (message.type === "tts.synthesize") {
      const modelsDir = this.workerPaths.enterModelsDir(message.config.modelsDir);
      const result = await this.getTtsProvider(modelsDir, message.config).synthesizeSpeech(
        message.text,
      );
      const chunks: Buffer[] = [];
      for await (const chunk of result.stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      this.sendOk(message.requestId, {
        audio: bufferToWorkerBytes(Buffer.concat(chunks)),
        format: result.format,
      });
      return;
    }

    if (message.type === "stt.transcribe") {
      const modelsDir = this.workerPaths.enterModelsDir(message.config.modelsDir);
      const result = await this.getSttProvider(
        modelsDir,
        message.config,
        message.model,
      ).transcribeAudio(workerBytesToBuffer(message.audio), message.format);
      this.sendOk(message.requestId, result);
      return;
    }

    if (message.type === "session.create") {
      const result = await this.createSession(message);
      this.sendOk(message.requestId, result);
      return;
    }

    this.handleSessionRequest(message);
  }

  dispose(): void {
    for (const sessionId of Array.from(this.sessions.keys())) {
      this.cleanupSession(sessionId);
    }
    for (const tts of this.ttsProviders.values()) {
      try {
        tts.free();
      } catch {
        // ignore
      }
    }
    for (const engine of this.sttEngines.values()) {
      engine.free();
    }
  }

  private getSttEngine(
    modelsDir: string,
    config: LocalSpeechWorkerConfig,
    model: "voice" | "dictation",
  ): LocalSttEngine {
    const modelId = sttModelId(config, model);
    const key = sttEngineKey(modelsDir, modelId);
    const existing = this.sttEngines.get(key);
    if (existing) {
      return existing;
    }
    const created = this.workerPaths.loadFromModelDir(
      modelsDir,
      getLocalSpeechModelDir(modelsDir, modelId),
<<<<<<< HEAD
    );
    const engine = getLocalSttEngine(modelId);
    const create = (dir: string) =>
      new SherpaOfflineRecognizerEngine(
        {
          modelDir: dir,
          engine,
          numThreads: 2,
          debug: 0,
          loadNative: this.loadNative,
          fileExists: this.fileExists,
        },
        this.logger,
      );
    // Some published archives keep the encoder weights in a second file beside the model.
    const created = hasExternalWeights(modelDir, engine, this.fileExists)
      ? this.workerPaths.loadInModelDir(modelDir, () => create("."))
      : create(modelDir);
=======
      () =>
        new SherpaOfflineRecognizerEngine(
          {
            modelDir: ".",
            engine: getLocalSttEngine(modelId),
            numThreads: 2,
            debug: 0,
            loadNative: this.loadNative,
            fileExists: this.fileExists,
          },
          this.logger,
        ),
    );
>>>>>>> refs/remotes/upstream/tags/v0.23.3
    this.sttEngines.set(key, created);
    return created;
  }

  private getSttProvider(
    modelsDir: string,
    config: LocalSpeechWorkerConfig,
    model: "voice" | "dictation",
  ): SherpaOnnxParakeetSTT {
    const modelId = sttModelId(config, model);
    const key = `${sttEngineKey(modelsDir, modelId)}:${model}`;
    const existing = this.sttProviders.get(key);
    if (existing) {
      return existing;
    }
    const created = new SherpaOnnxParakeetSTT(
      {
        engine: this.getSttEngine(modelsDir, config, model),
        ...(model === "dictation" ? { silencePeakThreshold: 0 } : {}),
      },
      this.logger,
    );
    this.sttProviders.set(key, created);
    return created;
  }

  private getTtsProvider(modelsDir: string, config: LocalSpeechWorkerConfig): SherpaOnnxTTS {
    const key = ttsKey(modelsDir, config);
    const existing = this.ttsProviders.get(key);
    if (existing) {
      return existing;
    }
    const modelId = ttsModelId(config);
    const modelDir = this.workerPaths.resolveRelative(
      modelsDir,
      getLocalSpeechModelDir(modelsDir, modelId),
    );
    const created = new SherpaOnnxTTS(
      {
        modelId,
        modelDir,
        engine: getLocalTtsEngine(modelId),
        speakerId: config.voiceTtsSpeakerId,
        speed: config.voiceTtsSpeed,
        loadNative: this.loadNative,
        fileExists: this.fileExists,
      },
      this.logger,
    );
    this.ttsProviders.set(key, created);
    return created;
  }

  private cleanupSession(sessionId: string): void {
    const unsubscribe = this.unsubscribeBySessionId.get(sessionId);
    if (unsubscribe) {
      for (const fn of unsubscribe) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
    }
    this.unsubscribeBySessionId.delete(sessionId);
    const session = this.sessions.get(sessionId);
    this.sessions.delete(sessionId);
    try {
      session?.close();
    } catch {
      // ignore
    }
  }

  private trackTranscriptionSession(
    sessionId: string,
    session: StreamingTranscriptionSession,
  ): void {
    session.on("committed", (payload) => {
      this.sendToParent({ type: "session.committed", sessionId, payload });
    });
    session.on("transcript", (payload) => {
      this.sendToParent({ type: "session.transcript", sessionId, payload });
    });
    session.on("error", (err) => {
      this.sendToParent({
        type: "session.error",
        sessionId,
        error: err instanceof Error ? err.message : String(err),
      });
    });
    this.unsubscribeBySessionId.set(sessionId, []);
  }

  private trackTurnDetectionSession(sessionId: string, session: TurnDetectionSession): void {
    session.on("speech_started", () => {
      this.sendToParent({ type: "session.speech_started", sessionId });
    });
    session.on("speech_stopped", () => {
      this.sendToParent({ type: "session.speech_stopped", sessionId });
    });
    session.on("error", (err) => {
      this.sendToParent({
        type: "session.error",
        sessionId,
        error: err instanceof Error ? err.message : String(err),
      });
    });
    this.unsubscribeBySessionId.set(sessionId, []);
  }

  private async createSession(
    message: Extract<LocalSpeechWorkerRequest, { type: "session.create" }>,
  ): Promise<{ requiredSampleRate: number }> {
    this.cleanupSession(message.sessionId);

    if (message.kind === "vad") {
      let vadModelPath: string | undefined;
      try {
        const modelsDir = this.workerPaths.enterModelsDir(message.config.modelsDir);
        vadModelPath = await this.provisionVadModel(modelsDir);
      } catch (err) {
        this.logger.warn({ err }, "Failed to prepare the models folder, falling back to bundled");
      }
      const provider = new SherpaSileroTurnDetectionProvider(
        { modelPath: vadModelPath, loadNative: this.loadNative },
        this.logger,
      );
      const session = provider.createSession({ logger: this.logger });
      this.trackTurnDetectionSession(message.sessionId, session);
      await session.connect();
      this.sessions.set(message.sessionId, session);
      return { requiredSampleRate: session.requiredSampleRate };
    }

    const modelsDir = this.workerPaths.enterModelsDir(message.config.modelsDir);
    const model = message.kind === "voiceStt" ? "voice" : "dictation";
<<<<<<< HEAD
    const engine = this.getSttEngine(modelsDir, message.config, model);
    const session =
      message.kind === "voiceStt"
        ? this.getSttProvider(modelsDir, message.config, "voice").createSession({
            logger: this.logger,
          })
        : new SherpaParakeetRealtimeTranscriptionSession({
            engine,
            speechSpans: await this.getSpeechSpanDetector(modelsDir, engine.sampleRate),
          });
=======
    const session = this.getSttProvider(modelsDir, message.config, model).createSession({
      logger: this.logger,
    });
>>>>>>> refs/remotes/upstream/tags/v0.23.3
    this.trackTranscriptionSession(message.sessionId, session);
    await session.connect();
    this.sessions.set(message.sessionId, session);
    return { requiredSampleRate: session.requiredSampleRate };
  }

  // FULCRA(FU-475): one detector for each models folder and rate. The native VAD is not reentrant,
  // but sessions decode on the worker's one thread.
  private getSpeechSpanDetector(
    modelsDir: string,
    sampleRate: number,
  ): Promise<SpeechSpanDetector> {
    const key = `${modelsDir}:${sampleRate}`;
    let detector = this.speechSpanDetectors.get(key);
    if (!detector) {
      detector = this.createSpeechSpanDetector(modelsDir, sampleRate);
      this.speechSpanDetectors.set(key, detector);
    }
    return detector;
  }

  private async createSpeechSpanDetector(
    modelsDir: string,
    sampleRate: number,
  ): Promise<SpeechSpanDetector> {
    try {
      const modelPath = await this.provisionVadModel(modelsDir);
      return new SileroSpeechSpanDetector({ modelPath, sampleRate, loadNative: this.loadNative });
    } catch (err) {
      // No VAD: dictation still works, and no word is removed from the model text.
      this.logger.warn({ err }, "No Silero VAD for dictation; trailing words are not trimmed");
      this.speechSpanDetectors.delete(`${modelsDir}:${sampleRate}`);
      return { detect: () => [] };
    }
  }

  private async provisionVadModel(modelsDir: string): Promise<string | undefined> {
    try {
      const provisionedPath = await this.ensureVadModel(modelsDir, this.logger);
      return this.workerPaths.resolveRelative(modelsDir, provisionedPath);
    } catch (err) {
      this.logger.warn({ err }, "Failed to provision Silero VAD model, falling back to bundled");
      return undefined;
    }
  }

  private sendOk(requestId: string, result?: unknown): void {
    this.sendToParent({ type: "response", requestId, ok: true, result });
  }

  private handleSessionRequest(message: LocalSpeechWorkerSessionRequest): void {
    if (message.type === "session.close") {
      this.cleanupSession(message.sessionId);
      this.sendOk(message.requestId);
      return;
    }

    const session = this.sessions.get(message.sessionId);
    switch (message.type) {
      case "session.append":
        session?.appendPcm16(workerBytesToBuffer(message.audio));
        break;
      case "session.commit":
        if (session && "commit" in session) {
          session.commit();
        }
        break;
      case "session.clear":
        if (session && "clear" in session) {
          session.clear();
        }
        break;
      case "session.flush":
        if (session && "flush" in session) {
          session.flush();
        }
        break;
      case "session.reset":
        if (session && "reset" in session) {
          session.reset();
        }
        break;
    }
    this.sendOk(message.requestId);
  }
}
