import { describe, expect, test, vi } from "vitest";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  existsSync,
  truncateSync,
  readFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import pino from "pino";

import {
  ensureSherpaOnnxModel,
  getSherpaOnnxModelDir,
  isSherpaOnnxModelInstalled,
} from "./model-downloader.js";
import { getSherpaOnnxModelSpec } from "./model-catalog.js";

function makeTmpDir(): string {
  return mkdtempSync(path.join(tmpdir(), "paseo-speech-models-"));
}

const logger = pino({ level: "silent" });

describe("sherpa model downloader", () => {
  test("rejects an incorrect retained archive before extraction", async () => {
    const modelsDir = makeTmpDir();
    const spec = getSherpaOnnxModelSpec("piper-fr-siwis");
    const archive = path.join(
      modelsDir,
      ".downloads",
      path.basename(new URL(spec.archiveUrl).pathname),
    );
    try {
      mkdirSync(path.dirname(archive), { recursive: true });
      writeFileSync(archive, "tampered");
      await expect(ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger })).rejects.toThrow(
        /size/i,
      );
      expect(existsSync(archive)).toBe(false);
      expect(existsSync(getSherpaOnnxModelDir(modelsDir, spec.id))).toBe(false);
    } finally {
      rmSync(modelsDir, { recursive: true, force: true });
    }
  });

  test("rejects tampered bytes of the expected size before extraction", async () => {
    const modelsDir = makeTmpDir();
    const spec = getSherpaOnnxModelSpec("piper-fr-siwis");
    const archive = path.join(
      modelsDir,
      ".downloads",
      path.basename(new URL(spec.archiveUrl).pathname),
    );
    try {
      mkdirSync(path.dirname(archive), { recursive: true });
      writeFileSync(archive, "tampered");
      truncateSync(archive, spec.downloadSizeBytes);
      await expect(ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger })).rejects.toThrow(
        /sha256/i,
      );
      expect(existsSync(archive)).toBe(false);
      expect(existsSync(getSherpaOnnxModelDir(modelsDir, spec.id))).toBe(false);
    } finally {
      rmSync(modelsDir, { recursive: true, force: true });
    }
  });

  test("does not download again for a day after a failed check", async () => {
    const modelsDir = makeTmpDir();
    const spec = getSherpaOnnxModelSpec("piper-fr-siwis");
    const archive = path.join(
      modelsDir,
      ".downloads",
      path.basename(new URL(spec.archiveUrl).pathname),
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("fetched"));
    const install = () => ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger });
    try {
      mkdirSync(path.dirname(archive), { recursive: true });
      writeFileSync(archive, "tampered");
      await expect(install()).rejects.toThrow(/size/i);
      await expect(install()).rejects.toThrow(/next download is after/);
      expect(fetchSpy).not.toHaveBeenCalled();
      vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 25 * 60 * 60_000 });
      await expect(install()).rejects.toThrow("fetched");
    } finally {
      vi.useRealTimers();
      fetchSpy.mockRestore();
      rmSync(modelsDir, { recursive: true, force: true });
    }
  });

  test("invalidates a partial legacy extraction when its cached archive is invalid", async () => {
    const root = makeTmpDir();
    const modelsDir = path.join(root, "models");
    const spec = getSherpaOnnxModelSpec("kokoro-en-v0_19");
    const sourceDir = path.join(root, "source", spec.extractedDir);
    const modelDir = getSherpaOnnxModelDir(modelsDir, spec.id);
    const archive = path.join(
      modelsDir,
      ".downloads",
      path.basename(new URL(spec.archiveUrl).pathname),
    );
    try {
      for (const dir of [sourceDir, modelDir]) {
        mkdirSync(path.join(dir, "espeak-ng-data"), { recursive: true });
        for (const filename of ["model.onnx", "voices.bin", "tokens.txt"]) {
          writeFileSync(path.join(dir, filename), "complete model data");
        }
      }
      mkdirSync(path.dirname(archive), { recursive: true });
      execFileSync("tar", ["cf", archive, "-C", path.dirname(sourceDir), spec.extractedDir]);
      writeFileSync(path.join(modelDir, "model.onnx"), "truncated");
      await expect(ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger })).rejects.toThrow(
        /size/i,
      );
      expect(await isSherpaOnnxModelInstalled(modelsDir, spec.id)).toBe(false);
      expect(existsSync(modelDir)).toBe(false);
      expect(existsSync(archive)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("getSherpaOnnxModelDir maps modelId to extractedDir", () => {
    const modelsDir = "/tmp/models";
    expect(getSherpaOnnxModelDir(modelsDir, "parakeet-tdt-0.6b-v2-int8")).toContain(
      "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8",
    );
    expect(getSherpaOnnxModelDir(modelsDir, "kokoro-en-v0_19")).toContain("kokoro-en-v0_19");
  });

  test("keeps an older Parakeet install and does not download it again", async () => {
    const modelsDir = makeTmpDir();
    const modelId = "parakeet-tdt-0.6b-v2-int8";
    const modelDir = getSherpaOnnxModelDir(modelsDir, modelId);
    mkdirSync(modelDir, { recursive: true });
    // The layout before the publisher split the weights: no encoder.int8.weights file.
    for (const name of ["encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"])
      writeFileSync(path.join(modelDir, name), "old");
    const fetchSpy = vi.fn(() => Promise.reject(new Error("no download expected")));
    vi.stubGlobal("fetch", fetchSpy);
    try {
      expect(await ensureSherpaOnnxModel({ modelsDir, modelId, logger })).toBe(modelDir);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(readFileSync(path.join(modelDir, "encoder.int8.onnx"), "utf8")).toBe("old");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("ensureSherpaOnnxModel succeeds without downloading when files exist", async () => {
    const modelsDir = makeTmpDir();
    const modelDir = getSherpaOnnxModelDir(modelsDir, "kokoro-en-v0_19");

    mkdirSync(path.join(modelDir, "espeak-ng-data"), { recursive: true });
    writeFileSync(path.join(modelDir, "model.onnx"), "x");
    writeFileSync(path.join(modelDir, "voices.bin"), "x");
    writeFileSync(path.join(modelDir, "tokens.txt"), "x");

    const out = await ensureSherpaOnnxModel({
      modelsDir,
      modelId: "kokoro-en-v0_19",
      logger,
    });

    expect(out).toBe(modelDir);
  });
});
