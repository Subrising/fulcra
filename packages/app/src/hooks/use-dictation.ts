<<<<<<< HEAD
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { AudioCaptureStartError, type AudioCaptureStartFailure } from "@/audio";
import {
  DictationStreamSender,
  type DictationFinishResult,
} from "@/dictation/dictation-stream-sender";
import { completeDictation } from "@/dictation/result";
import { useDictationAudioSource } from "@/hooks/use-dictation-audio-source";
import { generateMessageId } from "@/types/stream";
import { AttemptGuard } from "@/utils/attempt-guard";
=======
import { useCallback } from "react";
import { useStore } from "zustand";
import type { AudioCaptureStartFailure } from "@/audio";
>>>>>>> refs/remotes/upstream/tags/v0.23.1
import {
  dictationStore,
  selectDictation,
  type DictationTarget,
  type DictationSnapshot,
  type DictationStore,
} from "@/dictation";
import { useKeyedState } from "@/hooks/use-keyed-state";

export interface UseDictationOptions {
  /** Null while the composer takes no dictation: it shows none, and its actions do nothing. */
  target: DictationTarget | null;
  serverId: string;
  muteAudioWhileDictating: boolean;
  store?: DictationStore;
}

<<<<<<< HEAD
// FULCRA(FU-475): capture this long after the user stops, so the last word is not cut off.
const DICTATION_STOP_TAIL_MS = 400;

export function useDictation(options: UseDictationOptions): UseDictationResult {
  const { t } = useTranslation();
  const {
    client,
    onTranscript,
    onPartialTranscript,
    onError,
    onPermanentFailure,
    canStart,
    canConfirm,
    enableDuration = false,
  } = options;
=======
export interface UseDictationResult extends DictationSnapshot {
  startError: AudioCaptureStartFailure | null;
  clearStartError: () => void;
  startDictation: () => Promise<void>;
  confirmDictation: () => Promise<void>;
  confirmDictationAndSend: () => Promise<void>;
  /** Drops the recording, whether it is running, being transcribed or kept for a retry. */
  cancelDictation: () => Promise<void>;
  retryDictation: () => void;
  saveDictationRecording: () => Promise<void>;
}
>>>>>>> refs/remotes/upstream/tags/v0.23.1

/** A composer's view of its target's dictation. The dictation itself outlives the composer. */
export function useDictation({
  target,
  serverId,
  muteAudioWhileDictating,
  store = dictationStore,
}: UseDictationOptions): UseDictationResult {
  const targetKey = target?.key ?? null;
  const dictation = useStore(store, (state) => selectDictation(state, targetKey));
  const [startError, setStartError] = useKeyedState<AudioCaptureStartFailure | null, string | null>(
    targetKey,
    null,
  );

<<<<<<< HEAD
  const clearTranscriptState = useCallback(() => {
    latestPartialTranscriptRef.current = "";
    setPartialTranscript("");
  }, []);

  const clearStreamingState = useCallback(() => {
    senderRef.current?.clearAll();
    clearTranscriptState();
  }, [clearTranscriptState]);

  const startNewStream = useCallback(async (reason: string) => {
    await senderRef.current?.restartStream(reason);
  }, []);

  const ensureFinalTranscript = useCallback(
    async (finalSeq: number): Promise<DictationFinishResult> => {
      const result = await senderRef.current!.finish(finalSeq);
      return { ...result, text: result.text.trim() };
    },
    [],
  );

  useEffect(() => {
    if (!client) {
      return;
    }
    return client.subscribeConnectionStatus((next) => {
      if (next.status !== "connected") {
        return;
      }
      if (!isRecordingRef.current) {
        return;
      }
      void startNewStream("reconnect").catch((err) => {
        reportError(err, "Failed to restart dictation stream after reconnect");
      });
    });
  }, [client, reportError, startNewStream]);

  useEffect(() => {
    if (!client) {
      return;
    }
    return client.on("dictation_stream_partial", (message) => {
      if (message.type !== "dictation_stream_partial") {
        return;
      }
      const activeDictationId = senderRef.current?.getDictationId();
      if (!activeDictationId) {
        return;
      }
      if (message.payload.dictationId !== activeDictationId) {
        return;
      }
      const next = message.payload.text ?? "";
      latestPartialTranscriptRef.current = next;
      setPartialTranscript(next);
      onPartialTranscriptRef.current?.(next, { requestId: generateMessageId() });
    });
  }, [client]);

  const handleStreamingTranscriptionSuccess = useCallback(
    ({ text, nameEdits }: Pick<DictationFinishResult, "text" | "nameEdits">, requestId: string) => {
      setIsProcessing(false);
      isProcessingRef.current = false;
      const result = completeDictation({
        finalText: text,
        partialText: latestPartialTranscriptRef.current,
        recording: senderRef.current!,
      });
      if (result.kind === "empty") {
        setStatus(result);
        return;
      }
      setDuration(0);
      setStatus({ kind: "idle" });
      clearTranscriptState();
      onTranscriptRef.current?.(result.text, {
        requestId,
        nameEdits: text ? nameEdits : undefined,
      });
    },
    [clearTranscriptState],
  );

  const handleDictationFailure = useCallback(
    (failure: unknown) => {
      const normalized = toError(failure);
      const failureId = generateMessageId();
      stopDurationTracking();
      setIsProcessing(false);
      isProcessingRef.current = false;
      isRecordingRef.current = false;
      setIsRecording(false);

      if (senderRef.current?.hasSegments()) {
        setStatus({ kind: "failed" });
        onPermanentFailureRef.current?.(normalized, { requestId: failureId });
      } else {
        setStatus({ kind: "idle" });
      }

      reportError(normalized, "Failed to complete dictation");
    },
    [reportError, stopDurationTracking],
  );

  const audio = useDictationAudioSource({
    onPcmSegment: (audioData) => {
      senderRef.current?.enqueueSegment(audioData);
    },
    onError: (err) => {
      onErrorRef.current?.(err);
    },
    onInterruption: () => {
      try {
        senderRef.current?.cancel();
      } catch {
        // no-op
      }
      handleDictationFailure(new Error("Dictation was interrupted by another audio source."));
    },
  });
  const audioStopRef = useRef(audio.stop);
  useEffect(() => {
    audioStopRef.current = audio.stop;
  }, [audio.stop]);

=======
  const clearStartError = useCallback(() => setStartError(null), [setStartError]);
>>>>>>> refs/remotes/upstream/tags/v0.23.1
  const startDictation = useCallback(async () => {
    if (!target) return;
    setStartError(null);
    const failure = await store.start({
      target,
      serverId,
      muteOutput: muteAudioWhileDictating,
    });
    setStartError(failure);
  }, [muteAudioWhileDictating, serverId, setStartError, store, target]);
  const confirmDictation = useCallback(async () => {
<<<<<<< HEAD
    if (actionGateRef.current.confirming) {
      return;
    }
    if (!isRecordingRef.current || isProcessingRef.current) {
      return;
    }
    const confirmAllowed = canConfirm ? canConfirm() : true;
    if (!confirmAllowed) {
      return;
    }

    actionGateRef.current.confirming = true;
    setError(null);
    stopDurationTracking();
    setIsProcessing(true);
    isProcessingRef.current = true;

    const attemptId = attemptGuardRef.current.next();

    try {
      await audio.stop({ tailMs: DICTATION_STOP_TAIL_MS });
      attemptGuardRef.current.assertCurrent(attemptId);

      setStatus({ kind: "uploading" });
      isRecordingRef.current = false;
      setIsRecording(false);

      const finalSeq = senderRef.current?.getFinalSeq() ?? -1;
      if (finalSeq < 0) {
        // The daemon may already hold a stream (and a speech session) for this attempt.
        senderRef.current?.cancel();
        handleStreamingTranscriptionSuccess({ text: "" }, generateMessageId());
        return;
      }

      const transcriptText = await ensureFinalTranscript(finalSeq);
      attemptGuardRef.current.assertCurrent(attemptId);
      handleStreamingTranscriptionSuccess(transcriptText, generateMessageId());
    } catch (err) {
      if (err instanceof Error && err.name === "AttemptCancelledError") {
        return;
      }
      handleDictationFailure(err);
    } finally {
      actionGateRef.current.confirming = false;
    }
  }, [
    audio,
    canConfirm,
    handleDictationFailure,
    handleStreamingTranscriptionSuccess,
    stopDurationTracking,
    ensureFinalTranscript,
  ]);

  const retryFailedDictation = useCallback(async () => {
    if (!senderRef.current?.hasSegments()) {
      return;
    }
    setError(null);
    setStatus({ kind: "uploading" });
    setIsProcessing(true);
    isProcessingRef.current = true;

    try {
      if (!client?.isConnected) {
        throw new Error(t("common.errors.daemonClientDisconnected"));
      }
      senderRef.current.resetStreamForReplay();
      const finalSeq = senderRef.current.getFinalSeq();
      const text = await ensureFinalTranscript(finalSeq);
      handleStreamingTranscriptionSuccess(text, generateMessageId());
    } catch (err) {
      if (err instanceof Error && err.name === "AttemptCancelledError") {
        return;
      }
      handleDictationFailure(err);
    }
  }, [
    client,
    ensureFinalTranscript,
    handleDictationFailure,
    handleStreamingTranscriptionSuccess,
    t,
  ]);

  const discardFailedDictation = useCallback(() => {
    setIsProcessing(false);
    isProcessingRef.current = false;
    setDuration(0);
    setStatus({ kind: "idle" });
    setError(null);
    clearStreamingState();
  }, [clearStreamingState]);

  const reset = useCallback(() => {
    setIsRecording(false);
    isRecordingRef.current = false;
    setIsProcessing(false);
    isProcessingRef.current = false;
    stopDurationTracking();
    setDuration(0);
    setError(null);
    setStartError(null);
    setStatus({ kind: "idle" });
    clearStreamingState();
  }, [clearStreamingState, stopDurationTracking]);

  useEffect(() => {
    const attemptGuard = attemptGuardRef.current;
    const audioStop = audioStopRef;
    return () => {
      attemptGuard.cancel();
      stopDurationTracking();
      void audioStop.current().catch(() => undefined);
      senderRef.current?.dispose();
    };
  }, [stopDurationTracking]);
=======
    if (targetKey !== null) await store.confirm(targetKey, { autoSend: false });
  }, [store, targetKey]);
  const confirmDictationAndSend = useCallback(async () => {
    if (targetKey !== null) await store.confirm(targetKey, { autoSend: true });
  }, [store, targetKey]);
  const cancelDictation = useCallback(async () => {
    if (targetKey !== null) await store.cancel(targetKey);
  }, [store, targetKey]);
  const retryDictation = useCallback(() => {
    if (targetKey !== null) store.retry(targetKey);
  }, [store, targetKey]);
  const saveDictationRecording = useCallback(async () => {
    if (targetKey !== null) await store.saveRecording(targetKey);
  }, [store, targetKey]);
>>>>>>> refs/remotes/upstream/tags/v0.23.1

  return {
    ...dictation,
    startError,
    clearStartError,
    startDictation,
    confirmDictation,
    confirmDictationAndSend,
    cancelDictation,
    retryDictation,
    saveDictationRecording,
  };
}
