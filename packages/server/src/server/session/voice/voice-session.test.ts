import { Readable } from "node:stream";
import type { VoiceSpeakHandler } from "../../voice-types.js";
import { EventEmitter } from "node:events";
import pino from "pino";
import { describe, expect, test, vi } from "vitest";

import { VoiceSession, type VoiceSessionHost } from "./voice-session.js";
import type { ManagedAgent } from "../../agent/agent-manager.js";
import type { AgentPermissionRequest, AgentSessionConfig } from "../../agent/agent-sdk-types.js";
import { answerFromToolPolicy } from "../../agent/tool-policy.js";
import { buildVoiceModeSystemPrompt, buildVoiceModeToolPolicy } from "../../voice-config.js";
import type { ToolPolicy } from "@getpaseo/protocol/agent-types";
import type { SessionOutboundMessage } from "../../messages.js";
import type {
  SpeechToTextProvider,
  TextToSpeechProvider,
  StreamingTranscriptionCommittedEvent,
  StreamingTranscriptionEvent,
  StreamingTranscriptionSession,
} from "../../speech/speech-provider.js";
import type {
  TurnDetectionProvider,
  TurnDetectionSession,
} from "../../speech/turn-detection-provider.js";

const VOICE_AGENT_ID = "11111111-1111-4111-8111-111111111111";

class FakeVoiceTurnDetectionSession extends EventEmitter implements TurnDetectionSession {
  public readonly requiredSampleRate = 16000;

  async connect(): Promise<void> {}

  appendPcm16(_chunk: Buffer): void {}

  flush(): void {}
  reset(): void {}
  close(): void {}
}

class FakeVoiceSttSession extends EventEmitter implements StreamingTranscriptionSession {
  public readonly requiredSampleRate = 16000;
  public commitCount = 0;

  async connect(): Promise<void> {}

  appendPcm16(_pcm16le: Buffer): void {}

  commit(): void {
    this.commitCount += 1;
  }

  clear(): void {}
  close(): void {}

  emitCommitted(event: StreamingTranscriptionCommittedEvent): void {
    this.emit("committed", event);
  }

  emitTranscript(event: StreamingTranscriptionEvent): void {
    this.emit("transcript", event);
  }
}

interface FakeVoiceHost extends VoiceSessionHost {
  readonly emitted: SessionOutboundMessage[];
  readonly spokenInput: Array<{ agentId: string; text: string }>;
}

function createFakeHost(): FakeVoiceHost {
  const emitted: SessionOutboundMessage[] = [];
  const spokenInput: Array<{ agentId: string; text: string }> = [];
  return {
    emitted,
    spokenInput,
    emit: (msg) => {
      emitted.push(msg);
    },
    loadAgent: async (agentId) =>
      ({ id: agentId, config: { systemPrompt: undefined } }) as unknown as ManagedAgent,
    reloadAgentSession: async (agentId) => ({ id: agentId }) as unknown as ManagedAgent,
    cancelVoiceRestore: async () => false,
    async restoreVoiceConfig({ agentId, config }) {
      await this.reloadAgentSession(agentId, config);
    },
    sendSpokenInput: async (agentId, text) => {
      spokenInput.push({ agentId, text });
    },
    interruptAgentIfRunning: async () => {},
    hasActiveAgentRun: () => false,
  };
}

function createVoiceSession(tts: TextToSpeechProvider | null = null) {
  let speakHandler: VoiceSpeakHandler | undefined;
  const detector = new FakeVoiceTurnDetectionSession();
  const sttSession = new FakeVoiceSttSession();
  const stt: SpeechToTextProvider = {
    id: "local",
    createSession: vi.fn(() => sttSession),
  };
  const turnDetection: TurnDetectionProvider = {
    id: "local",
    createSession: vi.fn(() => detector),
  };
  const host = createFakeHost();
  const voiceSession = new VoiceSession({
    host,
    logger: pino({ level: "silent" }),
    sessionId: "voice-session-test",
    sttLanguage: "en",
    tts,
    voiceBridge: {
      registerVoiceSpeakHandler: (_id, handler) => {
        speakHandler = handler;
      },
    },
    stt,
    voice: { turnDetection },
  });
  return {
    voiceSession,
    detector,
    sttSession,
    host,
    speak: (args: Parameters<VoiceSpeakHandler>[0]) => {
      if (!speakHandler) throw new Error("Voice speak handler not registered");
      return speakHandler(args);
    },
  };
}

function isAudioOutput(message: SessionOutboundMessage): boolean {
  return message.type === "audio_output";
}

async function waitForAudioOutput(host: FakeVoiceHost): Promise<void> {
  await vi.waitFor(() =>
    expect(host.emitted.filter(isAudioOutput).length).toBeGreaterThanOrEqual(1),
  );
}

async function settle(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe("VoiceSession streaming transcription", () => {
  test.each(["another chat", "the same chat"])(
    "Late ON preserves a newer ON for %s",
    async (target) => {
      const { voiceSession, host } = createVoiceSession();
      const next =
        target === "the same chat" ? VOICE_AGENT_ID : "22222222-2222-4222-8222-222222222222";
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let ready!: () => void;
      const started = new Promise<void>((resolve) => {
        ready = resolve;
      });
      let loads = 0;
      host.loadAgent = async (id) =>
        ({
          id,
          config: { systemPrompt: ++loads === 1 ? "First" : "Second" },
        }) as unknown as ManagedAgent;
      vi.spyOn(host, "reloadAgentSession").mockImplementationOnce(async (id) => {
        ready();
        await held;
        return { id } as unknown as ManagedAgent;
      });
      const restore = vi.spyOn(host, "restoreVoiceConfig");
      const first = voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID, "first");
      await started;
      await voiceSession.handleSetVoiceMode(false);
      await voiceSession.handleSetVoiceMode(true, next, "second");
      expect(host.emitted).toContainEqual({
        type: "set_voice_mode_response",
        payload: expect.objectContaining({ requestId: "second", enabled: true, accepted: true }),
      });
      release();
      await first;
      expect(host.emitted).toContainEqual({
        type: "set_voice_mode_response",
        payload: expect.objectContaining({ requestId: "first", accepted: false }),
      });
      expect(voiceSession.isActiveForAgent(next)).toBe(true);
      expect(restore).toHaveBeenCalledTimes(next === VOICE_AGENT_ID ? 0 : 1);
      if (next !== VOICE_AGENT_ID)
        expect(restore).toHaveBeenCalledWith({
          agentId: VOICE_AGENT_ID,
          config: {
            systemPrompt: buildVoiceModeSystemPrompt("First", false),
            toolPolicy: undefined,
          },
        });
      await voiceSession.handleSetVoiceMode(false);
      expect(restore).toHaveBeenLastCalledWith({
        agentId: next,
        config: {
          systemPrompt: buildVoiceModeSystemPrompt("Second", false),
          toolPolicy: undefined,
        },
      });
    },
  );

  test.each(["before", "after"])(
    "Late ON finishes %s a failed ON for the same chat",
    async (order) => {
      const { voiceSession, host } = createVoiceSession();
      vi.spyOn(host, "loadAgent").mockResolvedValueOnce({
        id: VOICE_AGENT_ID,
        config: { systemPrompt: "First" },
      } as unknown as ManagedAgent);
      const started = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const restore = vi.spyOn(host, "restoreVoiceConfig");
      const reload = vi.spyOn(host, "reloadAgentSession").mockImplementationOnce(async (id) => {
        started.resolve();
        await release.promise;
        return { id } as unknown as ManagedAgent;
      });
      const first = voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID, "first");
      await started.promise;
      await voiceSession.handleSetVoiceMode(false);
      reload.mockImplementationOnce(async () => {
        if (order === "before") {
          release.resolve();
          await first;
        }
        throw new Error("No speak tool");
      });
      await expect(voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID)).rejects.toThrow(
        "No speak tool",
      );
      if (order === "after") {
        release.resolve();
        await first;
      }
      expect(restore).toHaveBeenCalledExactlyOnceWith({
        agentId: VOICE_AGENT_ID,
        config: { systemPrompt: buildVoiceModeSystemPrompt("First", false), toolPolicy: undefined },
      });
    },
  );

  test("Failed ON without prior voice settings needs no restore", async () => {
    const { voiceSession, host } = createVoiceSession();
    const reload = vi
      .spyOn(host, "reloadAgentSession")
      .mockRejectedValueOnce(new Error("No speak tool"));
    await expect(voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID)).rejects.toThrow(
      "No speak tool",
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("OFF stops input and playback within one second while restore waits", async () => {
    const { voiceSession, detector, host, speak } = createVoiceSession({
      async synthesizeSpeech() {
        return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
      },
    });
    const close = vi.spyOn(detector, "close");
    host.interruptAgentIfRunning = vi.fn();
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    const playback = speak({ text: "Still speaking." });
    await waitForAudioOutput(host);
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    host.reloadAgentSession = async () => {
      await wait;
      return { id: VOICE_AGENT_ID } as unknown as ManagedAgent;
    };
    const started = Date.now();
    const off = voiceSession.handleSetVoiceMode(false, VOICE_AGENT_ID, "off");
    try {
      expect(host.emitted).toContainEqual({
        type: "set_voice_mode_response",
        payload: expect.objectContaining({ requestId: "off", enabled: false, accepted: true }),
      });
      await playback;
      await settle();
      expect(close).toHaveBeenCalled();
      expect(Date.now() - started).toBeLessThan(1000);
      expect(host.interruptAgentIfRunning).not.toHaveBeenCalled();
    } finally {
      release();
      await off;
      await voiceSession.cleanup();
    }
  }, 2000);

  test("interrupts playback and the agent on speech detection without partial transcripts", async () => {
    const tts: TextToSpeechProvider = {
      id: "fake",
      async synthesizeSpeech() {
        return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
      },
    };
    const { voiceSession, detector, host, speak } = createVoiceSession(tts);
    const interrupted: string[] = [];
    async function recordInterruption(agentId: string) {
      interrupted.push(agentId);
    }
    host.interruptAgentIfRunning = recordInterruption;
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    const playback = speak({ text: "A spoken response." });
    try {
      await waitForAudioOutput(host);
      detector.emit("speech_started");
      await settle();
      expect(host.emitted).toContainEqual({
        type: "voice_input_state",
        payload: { isSpeaking: true },
      });
      expect(interrupted).toEqual([VOICE_AGENT_ID]);
      await playback;
    } finally {
      await voiceSession.cleanup();
      await playback.catch(() => {});
    }
  });

  test("session abort stops later audio even when the speak tool supplies its own signal", async () => {
    const tts: TextToSpeechProvider = {
      id: "fake",
      async synthesizeSpeech() {
        return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
      },
    };
    const { voiceSession, host, speak } = createVoiceSession(tts);
    const external = new AbortController();
    let abortRequested = false;
    const emit = host.emit;
    function acknowledgeLaterAudio(message: SessionOutboundMessage) {
      emit(message);
      if (message.type === "audio_output" && abortRequested)
        voiceSession.handleAudioPlayed(message.payload.id);
    }
    host.emit = acknowledgeLaterAudio;
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    const playback = speak({
      text: "First sentence. Second sentence. Third sentence.",
      signal: external.signal,
    });
    try {
      await waitForAudioOutput(host);
      abortRequested = true;
      // Voice mode sends the next sentence ahead of the confirmation, so a second segment may
      // already be out when the abort arrives. Nothing may be emitted after it.
      const emittedAtAbort = host.emitted.filter(isAudioOutput).length;
      await voiceSession.handleAbort();
      await playback;
      expect(host.emitted.filter(isAudioOutput)).toHaveLength(emittedAtAbort);
      expect(emittedAtAbort).toBeLessThanOrEqual(2);
      expect(external.signal.aborted).toBe(false);
    } finally {
      external.abort();
      await voiceSession.cleanup();
      await playback.catch(() => {});
    }
  });

  test("surfaces a refused voice-mode agent interruption", async () => {
    const { voiceSession, host } = createVoiceSession();
    host.interruptAgentIfRunning = vi.fn(async () => {
      throw new Error("active run cancellation was not acknowledged");
    });

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);

    await expect(voiceSession.handleAbort()).rejects.toThrow(
      "active run cancellation was not acknowledged",
    );
    expect(host.interruptAgentIfRunning).toHaveBeenCalledWith(VOICE_AGENT_ID);
    expect(host.emitted).toContainEqual(
      expect.objectContaining({
        type: "activity_log",
        payload: expect.objectContaining({
          type: "error",
          content: "Voice interruption failed: active run cancellation was not acknowledged",
          metadata: { voiceAbortFailed: true },
        }),
      }),
    );

    await voiceSession.cleanup();
  });

  test("delivers the streaming final transcript to the agent exactly once", async () => {
    const { voiceSession, detector, sttSession, host } = createVoiceSession();

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    detector.emit("speech_started");
    await settle();
    detector.emit("speech_stopped");
    await settle();
    sttSession.emitCommitted({ segmentId: "segment-1", previousSegmentId: null });
    sttSession.emitTranscript({
      segmentId: "segment-1",
      transcript: "ship the streaming final",
      isFinal: true,
      language: "en",
      avgLogprob: -0.1,
      isLowConfidence: false,
    });
    await settle();

    expect(sttSession.commitCount).toBe(1);
    expect(host.spokenInput).toEqual([
      { agentId: VOICE_AGENT_ID, text: "ship the streaming final" },
    ]);
    expect(host.emitted).toContainEqual(
      expect.objectContaining({
        type: "transcription_result",
        payload: expect.objectContaining({
          text: "ship the streaming final",
          language: "en",
          avgLogprob: -0.1,
        }),
      }),
    );

    await voiceSession.cleanup();
  });

  test("emits an empty transcript on finalization timeout without submitting to the agent", async () => {
    vi.useFakeTimers();
    try {
      const { voiceSession, detector, sttSession, host } = createVoiceSession();

      await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
      detector.emit("speech_started");
      await settle();
      detector.emit("speech_stopped");
      await settle();
      sttSession.emitCommitted({ segmentId: "segment-1", previousSegmentId: null });

      await vi.advanceTimersByTimeAsync(10_000);
      await settle();

      expect(host.spokenInput).toEqual([]);
      expect(host.emitted).toContainEqual(
        expect.objectContaining({
          type: "transcription_result",
          payload: expect.objectContaining({ text: "" }),
        }),
      );

      await voiceSession.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  test("filters a low-confidence streaming final without submitting to the agent", async () => {
    const { voiceSession, detector, sttSession, host } = createVoiceSession();

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    detector.emit("speech_started");
    await settle();
    detector.emit("speech_stopped");
    await settle();
    sttSession.emitCommitted({ segmentId: "segment-1", previousSegmentId: null });
    sttSession.emitTranscript({
      segmentId: "segment-1",
      transcript: "background noise",
      isFinal: true,
      avgLogprob: -2.5,
      isLowConfidence: true,
    });
    await settle();

    expect(host.spokenInput).toEqual([]);
    expect(host.emitted).toContainEqual(
      expect.objectContaining({
        type: "transcription_result",
        payload: expect.objectContaining({
          text: "",
          avgLogprob: -2.5,
          isLowConfidence: true,
        }),
      }),
    );

    await voiceSession.cleanup();
  });

  test("plays a speak call made after a turn that ended with an empty transcript", async () => {
    vi.useFakeTimers();
    try {
      const tts: TextToSpeechProvider = {
        id: "fake",
        async synthesizeSpeech() {
          return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
        },
      };
      const { voiceSession, detector, sttSession, host, speak } = createVoiceSession(tts);
      await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
      detector.emit("speech_started");
      await settle();
      detector.emit("speech_stopped");
      await settle();
      sttSession.emitCommitted({ segmentId: "segment-1", previousSegmentId: null });
      await vi.advanceTimersByTimeAsync(10_000);
      await settle();

      const playback = speak({ text: "A worker report." });
      try {
        await vi.waitFor(() => expect(host.emitted.filter(isAudioOutput)).toHaveLength(1));
      } finally {
        await voiceSession.cleanup();
        await playback.catch(() => {});
      }
    } finally {
      vi.useRealTimers();
    }
  });

  test("holds a speak call that arrives while the user is talking until the turn ends", async () => {
    const tts: TextToSpeechProvider = {
      id: "fake",
      async synthesizeSpeech() {
        return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
      },
    };
    const { voiceSession, detector, sttSession, host, speak } = createVoiceSession(tts);
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    detector.emit("speech_started");
    await settle();

    const playback = speak({ text: "A worker report." });
    try {
      await settle();
      expect(host.emitted.filter(isAudioOutput)).toHaveLength(0);

      detector.emit("speech_stopped");
      await settle();
      sttSession.emitCommitted({ segmentId: "segment-1", previousSegmentId: null });
      sttSession.emitTranscript({
        segmentId: "segment-1",
        transcript: "what did the worker find",
        isFinal: true,
        language: "en",
        avgLogprob: -0.1,
        isLowConfidence: false,
      });

      await vi.waitFor(() => expect(host.emitted.filter(isAudioOutput)).toHaveLength(1));
    } finally {
      await voiceSession.cleanup();
      await playback.catch(() => {});
    }
  });

  test("drops a held speak call when voice mode is turned off during the user's turn", async () => {
    const tts: TextToSpeechProvider = {
      id: "fake",
      async synthesizeSpeech() {
        return { stream: Readable.from([Buffer.from("audio")]), format: "pcm;rate=24000" };
      },
    };
    const { voiceSession, detector, host, speak } = createVoiceSession(tts);
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    detector.emit("speech_started");
    await settle();

    const playback = speak({ text: "A late report." });
    try {
      await settle();
      await voiceSession.handleSetVoiceMode(false, VOICE_AGENT_ID);
      await playback.catch(() => {});
      await settle();

      expect(host.emitted.filter(isAudioOutput)).toHaveLength(0);
    } finally {
      await voiceSession.cleanup();
    }
  });

  test("a held speak call returns when its own signal aborts, without waiting for the turn to end", async () => {
    const { voiceSession, detector, host, speak } = createVoiceSession();
    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID);
    detector.emit("speech_started");
    await settle();

    const cancel = new AbortController();
    const playback = speak({ text: "A cancelled report.", signal: cancel.signal });
    try {
      await settle();
      cancel.abort();
      await playback;
      expect(host.emitted.filter(isAudioOutput)).toHaveLength(0);
    } finally {
      await voiceSession.cleanup();
    }
  });

  test("rejects set_voice_mode and cleans up voice bridge when speak capability check fails", async () => {
    const events: string[] = [];
    const host = createFakeHost();
    const reloadOptions: Array<unknown> = [];
    host.reloadAgentSession = async (_agentId, _overrides, options) => {
      reloadOptions.push(options);
      throw new Error(
        "Voice mode is unavailable for provider 'pi': the session does not expose Paseo's 'speak' tool",
      );
    };
    const voiceSession = new VoiceSession({
      host,
      logger: pino({ level: "silent" }),
      sessionId: "voice-capability-reject-test",
      sttLanguage: "en",
      tts: null,
      stt: { id: "local", createSession: vi.fn(() => new FakeVoiceSttSession()) },
      voice: {
        turnDetection: {
          id: "local",
          createSession: vi.fn(() => new FakeVoiceTurnDetectionSession()),
        },
      },
      voiceBridge: {
        registerVoiceSpeakHandler: (id) => events.push(`register-speak:${id}`),
        unregisterVoiceSpeakHandler: (id) => events.push(`unregister-speak:${id}`),
        registerVoiceCallerContext: (id) => events.push(`register-ctx:${id}`),
        unregisterVoiceCallerContext: (id) => events.push(`unregister-ctx:${id}`),
      },
    });

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID, "req-voice-1");

    expect(reloadOptions).toEqual([{ requireVoiceSpeak: true }]);
    expect(events).toEqual([
      `register-speak:${VOICE_AGENT_ID}`,
      `register-ctx:${VOICE_AGENT_ID}`,
      `unregister-speak:${VOICE_AGENT_ID}`,
      `unregister-ctx:${VOICE_AGENT_ID}`,
    ]);
    expect(voiceSession.isActiveForAgent(VOICE_AGENT_ID)).toBe(false);
    expect(host.emitted).toContainEqual({
      type: "set_voice_mode_response",
      payload: {
        requestId: "req-voice-1",
        enabled: false,
        agentId: null,
        accepted: false,
        error:
          "Voice mode is unavailable for provider 'pi': the session does not expose Paseo's 'speak' tool",
      },
    });
  });

  test("unregisters voice bridge before reloading when disabling voice mode", async () => {
    const order: string[] = [];
    const host = createFakeHost();
    host.reloadAgentSession = async (agentId) => {
      order.push(`reload:${agentId}`);
      return { id: agentId } as unknown as ManagedAgent;
    };
    const voiceSession = new VoiceSession({
      host,
      logger: pino({ level: "silent" }),
      sessionId: "voice-disable-order-test",
      sttLanguage: "en",
      tts: null,
      stt: { id: "local", createSession: vi.fn(() => new FakeVoiceSttSession()) },
      voice: {
        turnDetection: {
          id: "local",
          createSession: vi.fn(() => new FakeVoiceTurnDetectionSession()),
        },
      },
      voiceBridge: {
        registerVoiceSpeakHandler: () => order.push("register-speak"),
        unregisterVoiceSpeakHandler: () => order.push("unregister-speak"),
        registerVoiceCallerContext: () => order.push("register-ctx"),
        unregisterVoiceCallerContext: () => order.push("unregister-ctx"),
      },
    });

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID, "req-on");
    order.length = 0;

    await voiceSession.handleSetVoiceMode(false, VOICE_AGENT_ID, "req-off");

    expect(order).toEqual(["unregister-speak", "unregister-ctx", `reload:${VOICE_AGENT_ID}`]);
  });

  const ownPolicy: ToolPolicy = {
    // The caller's own speak approval has to survive voice mode.
    preapproved: [
      { kind: "mcp", server: "paseo", tool: "speak" },
      { kind: "tool", name: "Read" },
    ],
    unmatched: "deny",
  };

  test.each([
    ["its own policy", ownPolicy],
    ["a policy left over from an unfinished voice session", buildVoiceModeToolPolicy(ownPolicy)],
  ])("preapproves speak during voice mode and restores an agent with %s", async (_, stored) => {
    const reloads: Array<Partial<AgentSessionConfig> | undefined> = [];
    const { voiceSession, host } = createVoiceSession();
    host.loadAgent = async (agentId) =>
      ({ id: agentId, config: { toolPolicy: stored } }) as unknown as ManagedAgent;
    host.reloadAgentSession = async (agentId, overrides) => {
      reloads.push(overrides);
      return { id: agentId } as unknown as ManagedAgent;
    };
    const request = (input: Partial<AgentPermissionRequest>): AgentPermissionRequest => ({
      id: "permission",
      provider: "claude",
      kind: "tool",
      name: "speak",
      ...input,
    });

    await voiceSession.handleSetVoiceMode(true, VOICE_AGENT_ID, "req-on");
    const voicePolicy = reloads[0]?.toolPolicy;

    const speakRequests = [
      request({ name: "mcp__paseo__speak", mcp: { server: "paseo", tool: "speak" } }),
      request({ name: "speak" }),
      request({ name: "paseo_speak" }),
    ];
    for (const speak of speakRequests) {
      expect(answerFromToolPolicy(voicePolicy, speak)).toEqual({ behavior: "allow" });
    }
    expect(
      answerFromToolPolicy(
        voicePolicy,
        request({ name: "mcp__other__speak", mcp: { server: "other", tool: "speak" } }),
      ),
    ).toMatchObject({ behavior: "deny" });

    await voiceSession.handleSetVoiceMode(false, VOICE_AGENT_ID, "req-off");

    expect(reloads[1]?.toolPolicy).toEqual(ownPolicy);
  });
});
