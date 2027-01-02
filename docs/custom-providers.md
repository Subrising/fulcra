# Custom provider configuration

Field reference for `agents.providers` in `$PASEO_HOME/config.json`. Start with the [custom providers guide](../public-docs/providers/custom.md). This page holds what that guide does not.

## Provider options

`agents.providers.<id>.options` sets defaults. An agent's own options deep-merge over them at each launch or resume. Objects merge. Arrays, scalars and `null` replace. Only the agent's own options are persisted. A derived provider inherits its base's options unless it sets its own.

<<<<<<< HEAD
The daemon deep-merges the agent's options over the provider defaults at each
session launch or resume. Plain objects merge recursively; arrays, scalars, and
`null` replace the base value. Only the agent's own options are persisted, so edits
to provider defaults apply on the next launch or resume. A profile inherits its
base provider's options unless it sets its own options record.

```json
{
  "agents": {
    "providers": {
      "codex": {
        "options": { "sandbox_mode": "read-only", "approval_policy": "never" }
      }
    }
  }
}
```

See the [SDK provider options guide](../public-docs/reference/sdk.md#provider-options) for
per-agent examples and provider-specific keys.

---

## Table of Contents

- [Extending a built-in provider](#extending-a-built-in-provider)
- [OpenCode with an existing v2 server](#opencode-with-an-existing-v2-server)
- [Z.AI (Zhipu) coding plan](#zai-zhipu-coding-plan)
- [Alibaba Cloud (Qwen) coding plan](#alibaba-cloud-qwen-coding-plan)
- [Codex with a custom OpenAI-compatible endpoint](#codex-with-a-custom-openai-compatible-endpoint)
- [Multiple profiles for the same provider](#multiple-profiles-for-the-same-provider)
- [Custom binary for a provider](#custom-binary-for-a-provider)
- [Disabling a provider](#disabling-a-provider)
- [ACP providers](#acp-providers)
- [Provider override reference](#provider-override-reference)

---

## Extending a built-in provider

Use `extends` to create a new provider entry that inherits from a built-in provider (claude, codex, copilot, opencode, pi, omp). The new provider gets its own entry in the provider list, with its own label, environment, and model definitions.

```json
{
  "agents": {
    "providers": {
      "my-claude": {
        "extends": "claude",
        "label": "My Claude",
        "description": "Claude with custom API endpoint",
        "env": {
          "ANTHROPIC_API_KEY": "sk-ant-...",
          "ANTHROPIC_BASE_URL": "https://my-proxy.example.com/v1"
        }
      }
    }
  }
}
```

Required fields for custom providers:

- `extends` — which built-in provider to inherit from (or `"acp"`)
- `label` — display name in the UI

See [Codex with a custom OpenAI-compatible endpoint](#codex-with-a-custom-openai-compatible-endpoint) below for the dedicated Codex example.

---
=======
Claude, Codex and OpenCode reject unknown keys. Keys and examples are in the [SDK guide](../public-docs/reference/sdk.md#provider-options).
>>>>>>> refs/remotes/upstream/tags/v0.23.0

## OpenCode with an existing v2 server

Paseo uses an explicitly configured server first, then a healthy registered local v2 service, then its own helper. It never stops a reused service.

Set `PASEO_OPENCODE_SERVER_URL` (absolute `http` or `https`) in the provider `env`. Add `PASEO_OPENCODE_SERVER_PASSWORD` if the server has authentication. A configured URL wins even when unreachable.

A configured server needs the Paseo bridge installed by hand. Start a session, then copy the directory named in the setup error into the server's global `plugins` directory. For a server on another machine, set `PASEO_OPENCODE_BRIDGE_PORT`, and set `PASEO_OPENCODE_BRIDGE_URL` to an address that reaches that port.

Agent MCP servers on a reused server need OpenCode 2.0.29 or newer.

Provider `env` variables other than these connection variables, `XDG_CONFIG_HOME`, `XDG_STATE_HOME` and `OPENCODE_CONFIG_DIR` make Paseo skip a registered service. With an explicit URL, they are an error.

## OMP profiles and Pi-compatible forks

OMP is built in and off by default. A second OMP profile extends `omp`. A fork that keeps Pi's `--mode rpc` extends `pi`. These are entries under `agents.providers`:

```json
{
  "omp-work": {
    "extends": "omp",
    "label": "Oh My Pi (Work)",
    "env": {
      "XDG_CONFIG_HOME": "~/.config/omp-work",
      "XDG_STATE_HOME": "~/.local/state/omp-work"
    },
    "options": { "sessionDir": "~/.local/state/omp-work/omp/agent/sessions" }
  },
  "my-pi-fork": {
    "extends": "pi",
    "label": "My Pi Fork",
    "command": ["my-pi-fork"],
    "options": { "sessionDir": "~/.my-pi-fork/sessions" }
  }
}
```

`options.sessionDir` is only for importing sessions started outside Paseo. `options.rpcTimeoutMs` overrides the RPC deadline, and for OMP also the startup deadline.

## Multiple instances of one provider

Each entry that extends a provider is an instance. In the app, choose **Duplicate** on a provider's page. Secret settings live in `$PASEO_HOME/paseo.db`, never in `config.json`.

## Adding a generic ACP provider

In the app, choose **Add provider**, then **Custom command**. The host runs the command without a shell, so `$VAR`, pipes and globs arrive as typed.

The command field splits on spaces. Single quotes keep text as written. Inside double quotes, backslashes pair up only in front of a double quote. Outside quotes, a backslash keeps a following space or quote.

Two `options` keys apply to ACP providers:

- `"supportsMcpServers": false` for an adapter that cannot create a session with MCP servers.
- `"clientCapabilities": { "fs": { "readTextFile": false, "writeTextFile": false }, "terminal": false }` to choose what Paseo runs on the host. Disable `terminal` for an agent in a container.

## Codex custom endpoints

A provider that extends `codex` with `OPENAI_BASE_URL` in `env` routes to that endpoint as `paseo:<provider-id>`. Paseo appends `/v1` if missing. The endpoint must speak the OpenAI Responses API. Set `models`, because Paseo does not discover them.

## Provider override reference

| Field              | Notes                                                                 |
| ------------------ | --------------------------------------------------------------------- |
| `extends`          | A registered provider ID, or `"acp"`. Required for a custom provider. |
| `label`            | Required for a custom provider.                                       |
| `description`      | Agents read it when they list providers.                              |
| `command`          | String array. Required for ACP.                                       |
| `env`              | String map.                                                           |
| `options`          | See [Provider options](#provider-options).                            |
| `models`           | Replaces the discovered model list.                                   |
| `additionalModels` | Adds models, or updates the fields you set on one with the same `id`. |
| `disallowedTools`  | Tool names, such as `WebSearch` for a third-party Claude endpoint.    |
| `paseoTools`       | See [Limit Paseo tools](../public-docs/mcp.md).                       |
| `enabled`          | `false` hides the provider.                                           |
| `order`            | Lowest first in provider lists. Entries without it follow.            |
| `instanceSettings` | Values for the settings the provider declares. No secrets.            |

A model has `id`, `label`, and optional `description`, `isDefault` and `thinkingOptions`. A thinking option has `id`, `label`, and optional `description` and `isDefault`.

- A static ACP model has no effort picker unless you set `thinkingOptions`. Use the values of the agent's `thought_level` setting as IDs.
- For a Claude model ID Paseo does not know, set `thinkingOptions` from `off`, `low`, `medium`, `high`, `xhigh` and `max`.
- The built-in `claude` provider also lists model IDs found in `~/.claude/settings.json`. Setting `models` replaces them too.
