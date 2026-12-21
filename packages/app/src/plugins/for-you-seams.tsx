// FULCRA(plugin-host): two app parts for the Command Centre's first screen (For you): the app's own dictation behind one
// button, and storage on this device, so an answer that waits for a connection survives a restart of the app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useState } from "react";
import { useHostRuntimeClient } from "@/runtime/host-runtime";
import { Button } from "@/components/ui/button";
import { useDictation } from "@/hooks/use-dictation";
import { touchTargetStyles } from "@/hooks/use-touch-targets";

const PREFIX = "@fulcra:plugin-ui:";
export const deviceStorage = {
  get: (key: string): Promise<string | null> => AsyncStorage.getItem(PREFIX + key),
  set: (key: string, value: string): Promise<void> => AsyncStorage.setItem(PREFIX + key, value),
};

export function dictationLabel(input: {
  failed: boolean;
  recording: boolean;
  processing: boolean;
}) {
  if (input.processing) return "Writing...";
  if (input.recording) return "Stop";
  return input.failed ? "Try again" : "Speak";
}

/** Tap to speak, tap again to stop. The text goes to the caller. A failed upload keeps the recording for a retry. */
export function DictationButton({
  serverId,
  disabled,
  onText,
}: {
  serverId: string;
  disabled?: boolean;
  onText(text: string): void;
}) {
  const client = useHostRuntimeClient(serverId);
  const [failed, setFailed] = useState(false);
  const onTranscript = useCallback(
    (text: string) => {
      setFailed(false);
      if (text.trim()) onText(text.trim());
    },
    [onText],
  );
  const onError = useCallback(() => setFailed(true), []);
  const dictation = useDictation({ client, onTranscript, onError });
  const retry = dictation.status === "failed";
  const press = useCallback(() => {
    if (dictation.isRecording) void dictation.confirmDictation();
    else if (retry) void dictation.retryFailedDictation();
    else void dictation.startDictation();
  }, [dictation, retry]);
  return (
    <Button
      variant="secondary"
      style={touchTargetStyles.text}
      disabled={disabled || !client || dictation.isProcessing}
      accessibilityLabel={dictation.isRecording ? "Stop speaking" : "Speak"}
      onPress={press}
    >
      {dictationLabel({
        failed: failed || retry,
        recording: dictation.isRecording,
        processing: dictation.isProcessing,
      })}
    </Button>
  );
}
