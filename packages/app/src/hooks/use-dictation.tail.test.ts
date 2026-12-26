/**
 * @vitest-environment jsdom
 */
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const stop = vi.hoisted(() => vi.fn(async () => undefined));
const cancel = vi.hoisted(() => vi.fn());

vi.mock("react-i18next", () => ({
  initReactI18next: { type: "3rdParty", init() {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/audio", () => ({ AudioCaptureStartError: class extends Error {} }));
vi.mock("@/types/stream", () => ({ generateMessageId: () => "id" }));
vi.mock("@/hooks/use-dictation-audio-source", () => ({
  useDictationAudioSource: () => ({ start: async () => undefined, stop, volume: 0 }),
}));
vi.mock("@/dictation/dictation-stream-sender", () => ({
  DictationStreamSender: class {
    cancel = cancel;
    setClient() {}
    clearAll() {}
    async restartStream() {}
    getFinalSeq = () => -1;
    getDictationId = () => "d1";
    hasSegments = () => false;
    getSegmentCount = () => 0;
  },
}));

import { useDictation } from "./use-dictation";

it("keeps the mic open on stop, and ends the daemon stream when nothing was heard (FU-475)", async () => {
  const { result } = renderHook(() =>
    useDictation({ client: null, onTranscript: () => undefined }),
  );
  await act(() => result.current.startDictation());
  await act(() => result.current.confirmDictation());
  expect(stop).toHaveBeenCalledWith({ tailMs: 400 });
  expect(cancel).toHaveBeenCalledTimes(1);
});
