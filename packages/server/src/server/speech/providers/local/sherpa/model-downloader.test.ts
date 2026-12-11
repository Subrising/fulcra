import { describe, expect, test } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, truncateSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import pino from "pino";

<<<<<<< HEAD
import { recordModelCompletion, hasCompleteModelFiles } from "./model-integrity.js";
import { ensureSherpaOnnxModel, getSherpaOnnxModelDir } from "./model-downloader.js";
=======
import {
  ensureSherpaOnnxModel,
  getSherpaOnnxModelDir,
  isSherpaOnnxModelInstalled,
} from "./model-downloader.js";
>>>>>>> refs/remotes/upstream/tags/v0.21.0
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
        writeFileSync(path.join(dir, "espeak-ng-data", "phondata"), "complete speech data");
        for (const filename of ["model.onnx", "voices.bin", "tokens.txt"]) {
          writeFileSync(path.join(dir, filename), "complete model data");
        }
      }
      mkdirSync(path.dirname(archive), { recursive: true });
      execFileSync("tar", ["cf", archive, "-C", path.dirname(sourceDir), spec.extractedDir]);
      writeFileSync(path.join(modelDir, "model.onnx"), "truncated");
<<<<<<< HEAD
      await ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger });
      expect(readFileSync(path.join(modelDir, "model.onnx"), "utf8")).toBe("complete model data");
      expect(await hasCompleteModelFiles(modelDir, spec.requiredFiles)).toBe(true);
=======
      await expect(ensureSherpaOnnxModel({ modelsDir, modelId: spec.id, logger })).rejects.toThrow(
        /size/i,
      );
      expect(await isSherpaOnnxModelInstalled(modelsDir, spec.id)).toBe(false);
      expect(existsSync(modelDir)).toBe(false);
>>>>>>> refs/remotes/upstream/tags/v0.21.0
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

  test("ensureSherpaOnnxModel succeeds without downloading when files exist", async () => {
    const modelsDir = makeTmpDir();
    const modelDir = getSherpaOnnxModelDir(modelsDir, "kokoro-en-v0_19");

    mkdirSync(path.join(modelDir, "espeak-ng-data"), { recursive: true });
    writeFileSync(path.join(modelDir, "espeak-ng-data", "phondata"), "fixture-data");
    writeFileSync(path.join(modelDir, "model.onnx"), "x");
    writeFileSync(path.join(modelDir, "voices.bin"), "x");
    writeFileSync(path.join(modelDir, "tokens.txt"), "x");

    await recordModelCompletion(modelDir, [
      "model.onnx",
      "voices.bin",
      "tokens.txt",
      "espeak-ng-data",
    ]);
    const out = await ensureSherpaOnnxModel({
      modelsDir,
      modelId: "kokoro-en-v0_19",
      logger,
    });

    expect(out).toBe(modelDir);
  });
});

test("complete model verification detects nonempty truncation and incomplete recursive data", async () => {
  const root = makeTmpDir();
  mkdirSync(path.join(root, "data"));
  writeFileSync(path.join(root, "model.onnx"), "complete-fixture-model");
  writeFileSync(path.join(root, "data", "phondata"), "complete-fixture-data");
  const required = ["model.onnx", "data"];
  expect(await hasCompleteModelFiles(root, required)).toBe(false);
  await recordModelCompletion(root, required);
  expect(await hasCompleteModelFiles(root, required)).toBe(true);
  writeFileSync(path.join(root, "model.onnx"), "x");
  expect(await hasCompleteModelFiles(root, required)).toBe(false);
});
