import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const requireFromTest = createRequire(import.meta.url);

function parseBooleanEntitlementKeys(plistPath: string): string[] {
  const xml = readFileSync(plistPath, "utf8");
  const keys: string[] = [];
  const pattern = /<key>([^<]+)<\/key>\s*<(true|false)\/>/g;
  for (const match of xml.matchAll(pattern)) {
    if (match[2] === "true") {
      keys.push(match[1]!);
    }
  }
  return keys.sort();
}

function writeExecutable(filePath: string, contents: string): void {
  writeFileSync(filePath, contents, "utf8");
  chmodSync(filePath, 0o755);
}

<<<<<<< HEAD
// The installed Linux layout: the sandbox launcher renames Electron to <name>.bin and puts a
// shell launcher at <name>, with the CLI shim under resources/bin. `productName` is a
// parameter because the shim has to keep working across the rename that broke it in the
// Desktop Packages job — the installed .deb resolved to /opt/Orca while the shim looked for
// Paseo.
function createFakePortableBundle(productName: string): { root: string; shimPath: string } {
  const root = mkdtempSync(join(tmpdir(), "paseo-cli-shim-portable-"));
  const shimPath = join(root, "resources", "bin", "paseo");

  mkdirSync(dirname(shimPath), { recursive: true });
  copyFileSync(join(packageRoot, "bin", "paseo"), shimPath);
  chmodSync(shimPath, 0o755);

  writeExecutable(
    join(root, `${productName}.bin`),
    [
      "#!/bin/sh",
      'printf "electron env=%s/%s cli=%s\\n" "$ELECTRON_RUN_AS_NODE" "$PASEO_NODE_ENV" "$PASEO_CLI"',
      'printf "args=%s\\n" "$*"',
      "",
    ].join("\n"),
  );
  return { root, shimPath };
}

function createFakeMacBundle(options: { includeHelper: boolean }): {
=======
function createFakeMacBundle(options: {
  includePluginHelper: boolean;
  includeGenericHelper?: boolean;
}): {
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  root: string;
  shimPath: string;
} {
  const root = mkdtempSync(join(tmpdir(), "paseo-cli-shim-test-"));
  const appPath = join(root, "Paseo.app");
  const contentsPath = join(appPath, "Contents");
  const resourcesPath = join(contentsPath, "Resources");
  const shimPath = join(resourcesPath, "bin", "paseo");
  const mainPath = join(contentsPath, "MacOS", "Paseo");
  const genericHelperPath = join(
    contentsPath,
    "Frameworks",
    "Paseo Helper.app",
    "Contents",
    "MacOS",
    "Paseo Helper",
  );
  const pluginHelperPath = join(
    contentsPath,
    "Frameworks",
    "Paseo Helper (Plugin).app",
    "Contents",
    "MacOS",
    "Paseo Helper (Plugin)",
  );

  mkdirSync(dirname(shimPath), { recursive: true });
  mkdirSync(dirname(mainPath), { recursive: true });
  copyFileSync(join(packageRoot, "bin", "paseo"), shimPath);
  chmodSync(shimPath, 0o755);

  writeExecutable(mainPath, "#!/bin/sh\necho main-executable\n");

  if (options.includeGenericHelper) {
    mkdirSync(dirname(genericHelperPath), { recursive: true });
    writeExecutable(genericHelperPath, "#!/bin/sh\necho generic-helper-executable\n");
  }

  if (options.includePluginHelper) {
    mkdirSync(dirname(pluginHelperPath), { recursive: true });
    writeExecutable(
      pluginHelperPath,
      [
        "#!/bin/sh",
        'printf "plugin-helper env=%s/%s cli=%s\\n" "$ELECTRON_RUN_AS_NODE" "$PASEO_NODE_ENV" "$PASEO_CLI"',
        'printf "args=%s\\n" "$*"',
        "",
      ].join("\n"),
    );
  }

  return { root, shimPath };
}

describe("desktop packaging", () => {
  it("uses an Electron runtime whose Squirrel handoff explicitly wakes ShipIt", () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
      devDependencies?: Record<string, string>;
    };
    const electronVersion = pkg.devDependencies?.electron ?? "0.0.0";
    const electronMajor = Number(electronVersion.split(".")[0]);

    expect(electronMajor).toBeGreaterThanOrEqual(44);
  });

  it("requires macOS 13 or newer in the packaged application", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain('minimumSystemVersion: "13.0.0"');
  });

  it("unpacks server zsh shell integration files for external shells", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain(
      "node_modules/@getpaseo/server/dist/server/terminal/shell-integration/**/*",
    );
    expect(config).not.toContain(
      "node_modules/@getpaseo/server/dist/src/terminal/shell-integration/**/*",
    );
  });

  it("excludes package debug/source files from the packaged app", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain("!**/*.map");
    expect(config).toContain("!node_modules/@getpaseo/*/src/**");
    expect(config).toContain("!node_modules/@getpaseo/**/*.test.*");
    expect(config).toContain("!node_modules/@getpaseo/**/*.spec.*");
  });

  it("excludes the bundled daemon web UI from the packaged app", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    expect(config).toContain("!node_modules/@getpaseo/server/dist/server/web-ui/**");
  });

  it("includes filesystem skills explicitly at the existing server catalog path", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
    const serverPackage = readFileSync(join(packageRoot, "..", "server", "package.json"), "utf8");
    const runtimeTrace = readFileSync(
      join(packageRoot, "..", "..", "scripts", "trace-daemon.mjs"),
      "utf8",
    );

    expect(config).toContain("from: ../../skills");
    expect(config).toContain("to: node_modules/@getpaseo/server/dist/server/skills");
    expect(config).not.toContain("to: bundled-skills");
    expect(serverPackage).toContain("fs.rmSync('dist/server/skills',{recursive:true,force:true})");
    expect(serverPackage).toContain("fs.cpSync('../../skills','dist/server/skills'");
    expect(runtimeTrace).toContain('"packages/server/dist/server/skills/**"');
  });

  // The OS only routes a deep link the installer registered. Name and scheme are asserted as
  // one block rather than as two independent substrings: a half-finished rename that leaves
  // the branded title beside the old scheme still registers a handler, just not the one the
  // app answers to, and two separate toContain calls pass straight through that.
  it("registers Orca conversation links with the operating system", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");

    // A Windows checkout materialises this file with CRLF, which is what broke the Windows
    // desktop unit job. Compare on normalised newlines: the claim is that the protocol name
    // and its scheme travel together under `protocols:`, which is a fact about the YAML, not
    // about the line endings the checkout happened to use.
    const normalize = (value: string) => value.replace(/\r\n/g, "\n");
    const protocols = /^protocols:\n\s+- name: Orca conversation link\n\s+schemes:\n\s+- orca$/m;
    const lf = normalize(config);

    expect(lf).toMatch(protocols);
    expect(normalize(lf.replace(/\n/g, "\r\n"))).toMatch(protocols);
  });

  // electron-builder packs production dependencies declared in package.json into
  // app.asar. Runtime code in runtime-paths.ts and bin/paseo dynamically resolves
  // these workspace packages by string, so static analysis (TypeScript, Knip) cannot
  // see the link. If a runtime-required workspace dep is dropped from
  // dependencies, the build still succeeds but ships a broken bundle. This
  // assertion is the safety net.
  it("declares all workspace packages required at runtime", () => {
    const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    const deps = pkg.dependencies ?? {};

    for (const required of ["@getpaseo/cli", "@getpaseo/server"]) {
      expect(deps[required], `${required} must be declared in dependencies`).toBe("*");
    }
  });

  it("launches the packaged macOS CLI through Helper (Plugin) instead of the main app or generic Helper", () => {
    if (process.platform === "win32") return;

    const bundle = createFakeMacBundle({
      includePluginHelper: true,
      includeGenericHelper: true,
    });
    try {
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`plugin-helper env=1/production cli=${bundle.shimPath}`);
      expect(result.stdout).toContain("node-entrypoint-runner.js");
      expect(result.stdout).toContain("node-script");
      expect(result.stdout).toContain("@getpaseo/cli/dist/index.js");
      expect(result.stdout).toContain("--version");
      expect(result.stdout).not.toContain("main-executable");
      expect(result.stdout).not.toContain("generic-helper-executable");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

<<<<<<< HEAD
  // The Desktop Packages job installed the .deb and the bundled CLI could not find its own
  // Electron: the launcher is named after productName, and the shim only knew the old one.
  // Both names are covered so neither direction of the rename breaks a packaged CLI.
  it.each(["Orca", "Paseo"])("resolves the bundled %s launcher on portable layouts", (product) => {
    if (process.platform === "win32") return;

    const bundle = createFakePortableBundle(product);
    try {
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`electron env=1/production cli=${bundle.shimPath}`);
      expect(result.stdout).toContain("node-entrypoint-runner.js");
      expect(result.stdout).toContain("node-script");
      expect(result.stdout).toContain("@getpaseo/cli/dist/index.js");
      expect(result.stdout).toContain("--version");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

  it("fails portable CLI startup when no bundled launcher exists", () => {
    if (process.platform === "win32") return;

    const bundle = createFakePortableBundle("Orca");
    try {
      rmSync(join(bundle.root, "Orca.bin"));
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Bundled app executable not found");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

  it("fails packaged macOS CLI startup when Helper is missing", () => {
=======
  it("fails packaged macOS CLI startup when Helper (Plugin) is missing", () => {
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    if (process.platform === "win32") return;

    const bundle = createFakeMacBundle({
      includePluginHelper: false,
      includeGenericHelper: true,
    });
    try {
      const result = spawnSync(bundle.shimPath, ["--version"], { encoding: "utf8" });

      expect(result.status).toBe(1);
<<<<<<< HEAD
      expect(result.stderr).toContain("Bundled Helper executable not found");
=======
      expect(result.stderr).toContain("Bundled Paseo Helper (Plugin) executable not found");
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      expect(result.stdout).not.toContain("main-executable");
      expect(result.stdout).not.toContain("generic-helper-executable");
    } finally {
      rmSync(bundle.root, { recursive: true, force: true });
    }
  });

  it("scopes macOS disable-library-validation to Helper (Plugin) while keeping main app and other helpers library-validated", () => {
    const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
    expect(config).toContain("hardenedRuntime: true");
    expect(config).toContain("sign: ./scripts/mac-sign.js");
    expect(config).toContain("entitlements: build/entitlements.mac.plist");
    expect(config).toContain("entitlementsInherit: build/entitlements.mac.inherit.plist");

    const appEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.plist"),
    );
    const inheritEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.inherit.plist"),
    );
    const pluginEntitlements = parseBooleanEntitlementKeys(
      join(packageRoot, "build", "entitlements.mac.plugin.plist"),
    );

    expect(appEntitlements).toEqual([
      "com.apple.security.cs.allow-jit",
      "com.apple.security.device.audio-input",
    ]);
    expect(appEntitlements).not.toContain("com.apple.security.cs.disable-library-validation");
    expect(appEntitlements).not.toContain("com.apple.security.cs.allow-unsigned-executable-memory");

    expect(inheritEntitlements).toEqual(["com.apple.security.cs.allow-jit"]);
    expect(inheritEntitlements).not.toContain("com.apple.security.cs.disable-library-validation");
    expect(inheritEntitlements).not.toContain("com.apple.security.device.audio-input");

    expect(pluginEntitlements).toEqual([
      "com.apple.security.cs.allow-jit",
      "com.apple.security.cs.allow-unsigned-executable-memory",
      "com.apple.security.cs.disable-library-validation",
    ]);
    for (const key of pluginEntitlements) {
      expect(key).not.toMatch(/^com\.apple\.security\.(device|personal-information|automation)\./);
    }
  });

  it("overrides only Helper (Plugin) entitlements through the mac.sign entry point while preserving electron-builder defaults", async () => {
    interface MacSignOptions {
      app: string;
      platform: string;
      optionsForFile?: (filePath: string) => Record<string, unknown>;
    }

    const macSign = requireFromTest(join(packageRoot, "scripts", "mac-sign.js")) as {
      default: (opts: MacSignOptions) => Promise<void>;
      sign: (opts: MacSignOptions) => Promise<void>;
      PLUGIN_HELPER_ENTITLEMENTS_PATH: string;
      createMacSigner: (deps?: {
        signAsync?: (opts: MacSignOptions) => Promise<void>;
        sleep?: (ms: number) => Promise<void>;
        maxAttempts?: number;
        baseDelayMs?: number;
      }) => (opts: MacSignOptions) => Promise<void>;
    };

    expect(macSign.default).toBe(macSign.sign);

    const appPath = "/tmp/release/mac-arm64/Paseo.app";
    const appPlist = join(packageRoot, "build", "entitlements.mac.plist");
    const inheritPlist = join(packageRoot, "build", "entitlements.mac.inherit.plist");
    const loginHelperPlist = join(packageRoot, "build", "entitlements.mac.login.plist");

    const received: MacSignOptions[] = [];
    const sleeps: number[] = [];
    const signMacApp = macSign.createMacSigner({
      signAsync: async (opts) => {
        received.push(opts);
        if (received.length < 3) {
          throw new Error("The timestamp service is not available.");
        }
      },
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      maxAttempts: 4,
      baseDelayMs: 100,
    });

    await signMacApp({
      app: appPath,
      platform: "darwin",
      optionsForFile: (filePath) => {
        let entitlements = inheritPlist;
        if (filePath === appPath) {
          entitlements = appPlist;
        } else if (filePath.includes("Library/LoginItems")) {
          entitlements = loginHelperPlist;
        }
        return {
          entitlements,
          hardenedRuntime: true,
          timestamp: "http://timestamp.apple.com/ts01",
          additionalArguments: ["--strict"],
        };
      },
    });

    expect(received).toHaveLength(3);
    expect(sleeps).toEqual([100, 200]);

    const forwarded = received[0]!;
    const forFile = (relativePath: string) =>
      forwarded.optionsForFile!(relativePath ? posix.join(appPath, relativePath) : appPath);

    expect(forFile("")).toEqual({
      hardenedRuntime: true,
      timestamp: "http://timestamp.apple.com/ts01",
      additionalArguments: ["--strict"],
      entitlements: appPlist,
    });

    expect(forFile("Contents/Frameworks/Paseo Helper (Plugin).app")).toEqual({
      hardenedRuntime: true,
      timestamp: "http://timestamp.apple.com/ts01",
      additionalArguments: ["--strict"],
      entitlements: macSign.PLUGIN_HELPER_ENTITLEMENTS_PATH,
    });
    expect(
      forFile("Contents/Frameworks/Paseo Helper (Plugin).app/Contents/MacOS/Paseo Helper (Plugin)")
        .entitlements,
    ).toBe(macSign.PLUGIN_HELPER_ENTITLEMENTS_PATH);

    for (const libraryValidatedPath of [
      "Contents/Frameworks/Paseo Helper.app",
      "Contents/Frameworks/Paseo Helper.app/Contents/MacOS/Paseo Helper",
      "Contents/Frameworks/Paseo Helper (GPU).app",
      "Contents/Frameworks/Paseo Helper (GPU).app/Contents/MacOS/Paseo Helper (GPU)",
      "Contents/Frameworks/Paseo Helper (Renderer).app",
      "Contents/Frameworks/Paseo Helper (Renderer).app/Contents/MacOS/Paseo Helper (Renderer)",
      "Contents/Frameworks/Squirrel.framework/Versions/A/Resources/ShipIt",
      "Contents/Resources/app.asar.unpacked/Paseo Helper (Plugin).app/Contents/MacOS/fake",
    ]) {
      expect(forFile(libraryValidatedPath).entitlements, libraryValidatedPath).toBe(inheritPlist);
    }

    expect(forFile("Contents/Library/LoginItems/Paseo Login Helper.app").entitlements).toBe(
      loginHelperPlist,
    );

    const masReceived: MacSignOptions[] = [];
    const masOpts: MacSignOptions = { app: appPath, platform: "mas" };
    await macSign.createMacSigner({
      signAsync: async (opts) => {
        masReceived.push(opts);
      },
    })(masOpts);
    expect(masReceived).toEqual([masOpts]);
  });

  it("verifies signed macOS entitlements and live ad-hoc addon dlopen behavior in packaged smoke", () => {
    const smoke = requireFromTest(join(packageRoot, "e2e", "packaged-app-smoke.js")) as {
      assertDarwinSigningAndLibraryValidation: (
        appPath: string,
        deps?: {
          platform?: NodeJS.Platform;
          arch?: string;
          log?: (message: string) => void;
          spawnSync?: (
            command: string,
            args: string[],
            options?: Record<string, unknown>,
          ) => { status: number | null; stdout: string; stderr: string };
        },
      ) => void;
    };

    const root = mkdtempSync(join(tmpdir(), "paseo-darwin-smoke-test-"));
    try {
      const appPath = join(root, "Paseo.app");
      const pluginHelperExe = join(
        appPath,
        "Contents",
        "Frameworks",
        "Paseo Helper (Plugin).app",
        "Contents",
        "MacOS",
        "Paseo Helper (Plugin)",
      );
      const genericHelperExe = join(
        appPath,
        "Contents",
        "Frameworks",
        "Paseo Helper.app",
        "Contents",
        "MacOS",
        "Paseo Helper",
      );
      const bundledAddon = join(
        appPath,
        "Contents",
        "Resources",
        "app.asar.unpacked",
        "node_modules",
        "@getpaseo",
        "server",
        "node_modules",
        "node-pty",
        "prebuilds",
        "darwin-arm64",
        "pty.node",
      );
      mkdirSync(dirname(pluginHelperExe), { recursive: true });
      mkdirSync(dirname(genericHelperExe), { recursive: true });
      mkdirSync(dirname(bundledAddon), { recursive: true });
      writeExecutable(pluginHelperExe, "#!/bin/sh\n");
      writeExecutable(genericHelperExe, "#!/bin/sh\n");
      writeFileSync(bundledAddon, "fake-mach-o");

      const entitlementsByPath = new Map<string, string>([
        [appPath, readFileSync(join(packageRoot, "build", "entitlements.mac.plist"), "utf8")],
        [
          join(appPath, "Contents", "Frameworks", "Paseo Helper.app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Paseo Helper (GPU).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Paseo Helper (Renderer).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.inherit.plist"), "utf8"),
        ],
        [
          join(appPath, "Contents", "Frameworks", "Paseo Helper (Plugin).app"),
          readFileSync(join(packageRoot, "build", "entitlements.mac.plugin.plist"), "utf8"),
        ],
      ]);

      const invocations: Array<{ command: string; args: string[] }> = [];
      const createFakeSpawn = (overrides?: {
        genericHelperResult?: { status: number; stdout: string; stderr: string };
        sipEnabled?: boolean;
        missingRuntimeFlagFor?: string;
        entitlementsOverride?: Map<string, string>;
      }) => {
        const map = overrides?.entitlementsOverride ?? entitlementsByPath;
        const sipStatusLine = `System Integrity Protection status: ${overrides?.sipEnabled === false ? "disabled" : "enabled"}.\n`;
        const genericHelperResult = overrides?.genericHelperResult ?? {
          status: 1,
          stdout: "",
          stderr:
            "Error: dlopen(pty.node): code signature not valid for use in process: mapping process and mapped file (non-platform) have different Team IDs",
        };
        return (command: string, args: string[]) => {
          invocations.push({ command, args });
          if (command === "codesign") {
            if (args[0] === "-d" && args[1] === "-v") {
              const flags =
                overrides?.missingRuntimeFlagFor === args[2]
                  ? "flags=0x0(none)"
                  : "flags=0x10000(runtime)";
              return { status: 0, stdout: "", stderr: `CodeDirectory v=20500 size=100 ${flags}\n` };
            }
            if (args[0] === "-d" && args[1] === "--entitlements") {
              return { status: 0, stdout: map.get(args[3]!) ?? "", stderr: "" };
            }
            if (args[0] === "--force") {
              return { status: 0, stdout: "", stderr: "" };
            }
          }
          if (command === "csrutil") {
            return { status: 0, stdout: sipStatusLine, stderr: "" };
          }
          if (command === pluginHelperExe) {
            return { status: 0, stdout: "fork,open,process,resize\n", stderr: "" };
          }
          if (command === genericHelperExe) {
            return genericHelperResult;
          }
          return { status: 1, stdout: "", stderr: `Unexpected command: ${command}` };
        };
      };

      const addonLoadedResult = { status: 0, stdout: "fork,open,process,resize\n", stderr: "" };

      smoke.assertDarwinSigningAndLibraryValidation(appPath, {
        platform: "darwin",
        arch: "arm64",
        log: () => {},
        spawnSync: createFakeSpawn(),
      });

      expect(
        invocations.some((call) => call.command === "codesign" && call.args[0] === "--force"),
      ).toBe(true);
      expect(invocations.some((call) => call.command === pluginHelperExe)).toBe(true);
      expect(invocations.some((call) => call.command === genericHelperExe)).toBe(true);

      // When SIP is enabled, generic Helper must reject the ad-hoc-signed addon.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: addonLoadedResult,
            sipEnabled: true,
          }),
        }),
      ).toThrow(/Expected generic Helper to reject ad-hoc-signed addon/);

      // When host SIP is disabled (e.g. GitHub Actions macOS runners), the smoke still passes
      // after confirming Hardened Runtime flags, per-bundle entitlements, and Helper (Plugin) dlopen.
      const sipDisabledLogs: string[] = [];
      smoke.assertDarwinSigningAndLibraryValidation(appPath, {
        platform: "darwin",
        arch: "arm64",
        log: (message) => sipDisabledLogs.push(message),
        spawnSync: createFakeSpawn({
          genericHelperResult: addonLoadedResult,
          sipEnabled: false,
        }),
      });
      expect(sipDisabledLogs.some((line) => line.includes("host SIP is disabled"))).toBe(true);

      // Even when SIP is disabled, an unrelated non-zero generic Helper failure must still fail smoke.
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            genericHelperResult: { status: 134, stdout: "", stderr: "Abort trap: 6" },
            sipEnabled: false,
          }),
        }),
      ).toThrow(/Expected generic Helper to reject ad-hoc-signed addon/);

      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({
            missingRuntimeFlagFor: join(appPath, "Contents", "Frameworks", "Paseo Helper.app"),
          }),
        }),
      ).toThrow(/Expected Hardened Runtime flag on Paseo Helper\.app/);

      const badEntitlements = new Map(entitlementsByPath);
      badEntitlements.set(
        appPath,
        readFileSync(join(packageRoot, "build", "entitlements.mac.plugin.plist"), "utf8"),
      );
      expect(() =>
        smoke.assertDarwinSigningAndLibraryValidation(appPath, {
          platform: "darwin",
          arch: "arm64",
          log: () => {},
          spawnSync: createFakeSpawn({ entitlementsOverride: badEntitlements }),
        }),
      ).toThrow(/Unexpected macOS entitlements on Paseo\.app/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

it("installs the Linux helper as root-owned 4755 regardless of root's namespace access", () => {
  const config = readFileSync(join(packageRoot, "electron-builder.yml"), "utf8");
  expect(config).toContain("afterInstall: scripts/linux-sandbox/after-install.tpl");
  const installer = readFileSync(
    join(packageRoot, "scripts/linux-sandbox/after-install.tpl"),
    "utf8",
  );
  expect(installer).not.toContain("unshare");
  expect(installer).toContain("chown root:root '/opt/${sanitizedProductName}/chrome-sandbox'");
  expect(installer).toContain("chmod 4755 '/opt/${sanitizedProductName}/chrome-sandbox'");
  expect(installer).not.toContain("chmod 0755");
});

it("prunes bundled Claude Agent SDK binaries whether hoisted or nested under @getpaseo/server", async () => {
  const afterPack = requireFromTest("../../scripts/after-pack.js").default as (context: {
    appOutDir: string;
    electronPlatformName: string;
    arch: number;
  }) => Promise<void>;

  const root = mkdtempSync(join(tmpdir(), "paseo-after-pack-claude-sdk-"));
  try {
    const appOutDir = join(root, "dist");
    const unpackedNodeModules = join(
      appOutDir,
      "Paseo.app",
      "Contents",
      "Resources",
      "app.asar.unpacked",
      "node_modules",
    );
    const roots = [
      unpackedNodeModules,
      join(unpackedNodeModules, "@getpaseo", "server", "node_modules"),
    ];

    const fixtures = roots.map((moduleRoot) => {
      const bundledDir = join(moduleRoot, "@anthropic-ai", "claude-agent-sdk-darwin-arm64");
      const bundledBinary = join(bundledDir, "claude");
      const foreignRipgrepDir = join(
        moduleRoot,
        "@anthropic-ai",
        "claude-agent-sdk",
        "vendor",
        "ripgrep",
        "x64-linux",
      );
      const foreignRipgrep = join(foreignRipgrepDir, "rg");
      const keptRipgrep = join(
        moduleRoot,
        "@anthropic-ai",
        "claude-agent-sdk",
        "vendor",
        "ripgrep",
        "arm64-darwin",
        "rg",
      );
      mkdirSync(dirname(bundledBinary), { recursive: true });
      mkdirSync(dirname(foreignRipgrep), { recursive: true });
      mkdirSync(dirname(keptRipgrep), { recursive: true });
      writeFileSync(bundledBinary, "fake-claude-binary");
      writeFileSync(foreignRipgrep, "foreign-rg");
      writeFileSync(keptRipgrep, "kept-rg");
      return { bundledDir, foreignRipgrepDir, keptRipgrep };
    });

    await afterPack({ appOutDir, electronPlatformName: "darwin", arch: 3 });

    for (const { bundledDir, foreignRipgrepDir, keptRipgrep } of fixtures) {
      expect(existsSync(bundledDir)).toBe(false);
      expect(existsSync(foreignRipgrepDir)).toBe(false);
      expect(existsSync(keptRipgrep)).toBe(true);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
