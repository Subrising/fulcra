import path from "node:path";
import pino from "pino";
import { describe, expect, it } from "vitest";

import { LocalSpeechWorkerRuntime } from "./worker-runtime.js";
import type { SherpaOnnxNodeModule } from "./sherpa/sherpa-onnx-node-loader.js";
import type { LocalSpeechWorkerConfig } from "./worker-protocol.js";

const modelsDir = path.resolve("models-under-test");
const modelDir = path.join(modelsDir, "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8");

/** Runs one recognizer load with a fake native module and records where it ran. */
async function load(options: { weightsFile: boolean; fails?: boolean }) {
  let cwd = process.cwd();
  const loads: Array<{ cwd: string; encoder: string }> = [];
  const replies: Array<{ ok?: boolean }> = [];
  const native = {
    OfflineRecognizer: class {
      constructor(config: { modelConfig: { transducer: { encoder: string } } }) {
        loads.push({ cwd, encoder: config.modelConfig.transducer.encoder });
        if (options.fails) throw new Error("load failed");
      }
      free() {}
    },
  } as unknown as SherpaOnnxNodeModule;
  const runtime = new LocalSpeechWorkerRuntime({
    sendToParent: (message) => replies.push(message as { ok?: boolean }),
    logger: pino({ level: "silent" }),
    loadNative: () => native,
    fileExists: (file) => !file.endsWith(".weights") || options.weightsFile,
    mkdirSync: () => undefined,
    chdir: (dir) => {
      cwd = path.resolve(cwd, dir);
    },
    ensureVadModel: async () => {
      throw new Error("no VAD in this test");
    },
  });
  await runtime.handleMessage({
    type: "session.create",
    requestId: "r",
    sessionId: "s",
    kind: "dictationStt",
    config: {
      modelsDir,
      voiceSttModel: "parakeet-tdt-0.6b-v2-int8",
      dictationSttModel: "parakeet-tdt-0.6b-v2-int8",
      voiceTtsModel: "kokoro-en-v0_19",
    } satisfies LocalSpeechWorkerConfig,
  });
  return { loads, replies, cwd };
}

describe("a model with an external weights file", () => {
  it("is loaded from its own folder, and the worker then returns to the models folder", async () => {
    const result = await load({ weightsFile: true });
    expect(result.loads).toEqual([{ cwd: modelDir, encoder: "encoder.int8.onnx" }]);
    expect(result.cwd).toBe(modelsDir);
    expect(result.replies.at(-1)?.ok).toBe(true);
  });

  it("returns to the models folder when the load fails", async () => {
    const result = await load({ weightsFile: true, fails: true });
    expect(result.cwd).toBe(modelsDir);
    expect(result.replies.at(-1)?.ok).toBe(false);
  });

  it("leaves an older model with one file as before", async () => {
    const result = await load({ weightsFile: false });
    expect(result.loads).toEqual([
      {
        cwd: modelsDir,
        encoder: "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/encoder.int8.onnx",
      },
    ]);
  });
});
