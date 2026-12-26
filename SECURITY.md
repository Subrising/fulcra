# Security

Fulcra follows a client-server architecture, similar to Docker. The daemon runs on your machine and manages your coding agents. Clients (the mobile app, CLI, or web interface) connect to the daemon to monitor and control those agents.

Workspaces and agent processes run on the selected host. Connected clients receive the content you view, and provider CLIs may send prompts and code to their configured services. Local-first does not mean provider requests stay offline.

## Architecture

The Fulcra daemon can run anywhere you want to execute agents: your laptop, a Mac Mini, a VPS, or a Docker container. The daemon listens for connections and manages agent lifecycles.

Clients connect to the daemon over WebSocket. There are two ways to establish this connection:

- **Relay connection** — The daemon connects outbound to an existing Fulcra relay by default, and clients meet it there. No open ports required.
- **Direct connection** — The daemon listens on a network address and clients connect directly.

## Relay threat model

Fulcra v0.2 defaults to the retained upstream endpoint `relay.paseo.sh:443`; it is not an owned Fulcra relay service. A local direct owner can configure another endpoint. The relay Worker is unchanged. Hosts connect outbound to it. The relay sees IP addresses, host identifiers, connection timing, frame sizes, public handshake keys and a fresh session challenge. It does not receive private encryption keys or plaintext application messages.

Pairing v3 uses an out-of-band `fulcra://pair#offer=…` link or QR code. The offer pins the host's Curve25519 public key and carries a single-use secret with a ten-minute default expiry. The daemon stores only the secret hash; claiming consumes it before the reply. At most four offers are outstanding. A new app refuses version-2 offers with an update instruction. An old app against a v3 host can still receive a masked relay close and retry without that clear instruction.

<<<<<<< HEAD
Each app installation keeps a long-lived device key. The desktop app keeps it in the Electron main process, wrapped with safeStorage (the app's keychain entry on macOS); an older plaintext copy in renderer storage moves there unchanged on first use and is then deleted, so paired hosts keep admitting the device. iOS, Android and the browser still keep it unencrypted in app storage: anyone who can read that storage can act as the device to every paired host until you revoke it. Don't describe these device keys as OS-protected. Both parties derive session keys from the client ephemeral key, device key, host key, host identifier and a fresh daemon challenge. Separate direction keys and strictly increasing 64-bit counters reject reflection, duplicated frames, counter gaps and captured-session replay. The daemon admits a session only after decrypting a device proof and checking its registry or a valid pairing claim.

A paired device can run code as the host user through terminals and agents, like any local process running as that user. **Revocation, not the permission list, is the containment for paired-device access.** RPC restrictions are not an OS-user sandbox and cannot undo code already executed or persistence a hostile device installed. The local CLI `paseo daemon pair` mints directly under the rule **local user = owner**. Plugin service sessions are excluded from pairing, device-management and relay-endpoint RPCs. Command Centre management remains separately fenced by V1.1b cryptographic authentication evidence; neither a device principal nor unpassworded loopback carries that evidence.
=======
1. The daemon generates a persistent Curve25519 keypair on first run and stores it at `$PASEO_HOME/daemon-keypair.json` with mode `0600`
2. The pairing URL (rendered as a QR code or opened directly) carries the daemon's public key in its URL fragment (`https://app.paseo.sh/#offer=...`). Fragments are not sent to the web server, so `app.paseo.sh` never sees the key.
3. When the phone connects via the relay, it generates fresh ephemeral keys and sends an `e2ee_hello` message. The daemon will not process any application messages until this handshake completes.
4. Updated peers run a Noise `NK` handshake (`Noise_NK_25519_ChaChaPoly_SHA256`) keyed to the daemon's static key: the `e2ee_hello` carries the first Noise message and the daemon's `e2ee_ready` carries the second. Every later frame is a counter-nonced ChaCha20-Poly1305 record. When either side predates this, the session falls back to the legacy construction: a Curve25519 ECDH shared key with XSalsa20-Poly1305 (NaCl `box`) and a random `[24-byte nonce][ciphertext]` bundle. Both modes negotiate `binaryCiphertext`. In protected mode every record then travels as a WebSocket binary frame, and an authenticated `kind` byte inside the record says whether the plaintext is text or binary. In legacy mode negotiated application text is carried as a base64 WebSocket text frame and application binary as a raw WebSocket binary frame. A peer that does not negotiate the capability uses base64 text frames for both kinds. [docs/relay-endpoint-security.md](docs/relay-endpoint-security.md) has the exact mapping.

After negotiation the receiver never guesses whether authenticated plaintext is text or binary from its byte contents: protected mode reads the authenticated `kind` byte and legacy mode reads the WebSocket opcode. The plaintext handshake remains WebSocket text and contains only public keys and capability declarations.

When both peers negotiate a frame codec (`frame_codecs`), frames of 1024 bytes or more are compressed statelessly per frame before encryption. Compression never shares dictionary state across frames and enforces the 100 MiB logical message limit as a hard decompression cap. `hello` and the `server_info` that answers it are never compressed: the client selects its codec from `server_info`, and the relay E2EE downgrade check reads `server_info` as text. Clients do not advertise codecs on loopback connections, where compression costs CPU and saves no bandwidth. As with any compression before encryption, compressed frame lengths remain observable to the relay.
>>>>>>> refs/remotes/upstream/tags/v0.22.4

A paired device receives owner permissions except `command-centre.manage` and `access.manage`; it retains `daemon.manage`. A device principal cannot resume the local owner's session. Registry parsing also strips the two excluded permissions. A device principal gets management authentication evidence only on its own relay sockets, and only while this Mac's owner allows Command Centre for that device ([permissions](docs/permissions.md)). New offers and relay endpoint changes require a local direct owner connection.

Revocation immediately denies the device in memory, detaches and closes its sockets, and cleans up its sessions before waiting for registry persistence. Admission checks that in-memory denial across registry instances. Persistence retries for up to one second; a failure keeps the device denied until the daemon stops, and the owner must retry or stop the daemon and revoke offline before restarting. Pairing shows the host name and a 128-bit public-key fingerprint. Malformed offer and handshake errors never echo the raw input. The app refuses a changed host key for a known host identifier; removing the old host and pairing again is an explicit action.

The unchanged relay has no authenticated host-slot token. It can replace a transport slot, drop traffic, delay it or prevent connections; endpoint host-key authentication still prevents impersonation. A leaked unused offer can be claimed by an attacker before its owner uses it. A stolen paired device is a powerful host operator until revoked. App storage is not OS-protected secret storage in this version, and a stolen host private key can expose captured traffic: forward secrecy against host-key theft is not provided. A hostile process running as the daemon's OS user remains inside the local trust boundary.

<<<<<<< HEAD
See [self-hosting and recovery](docs/relay-self-host.md). Identity rotation requires a stopped daemon and unpairs every device.
=======
- **Impersonate the daemon to your phone** — Without the daemon's secret key, it cannot derive the shared key, so any traffic it injects fails authenticated decryption on the phone
- **Open a session without pairing** — The daemon's public key is carried only in the pairing offer and is never sent to the relay. With a daemon password configured, the daemon also rejects any relay client that does not send the right password inside the encrypted channel.
- **Read your traffic** — After the handshake every message is encrypted: ChaCha20-Poly1305 in protected mode, XSalsa20-Poly1305 (NaCl box) in legacy mode
- **Forge messages** — Both constructions are authenticated encryption; a tampered message is rejected in either mode
- **Replay old messages** — In protected mode the daemon contributes a fresh ephemeral key to every session and every record carries a strictly increasing counter, so a recorded session cannot be replayed into a new one and a duplicated, reordered, or reflected record closes the session. Legacy mode has neither property: it uses random nonces, and a daemon configured to admit legacy clients accepts a recorded legacy transcript (hello, credentials, commands) as a new session. Protected mode is required by default (`daemon.relay.requireProtectedSecurity: true`); set it to `false` only if you still need to connect with an older client.
>>>>>>> refs/remotes/upstream/tags/v0.22.4

Relay admission requires the paired-device handshake and its fresh owner grants. A password or anonymous `hello` never substitutes for the device identity.

The app binds each saved host to one daemon key. If you open a pairing link for a saved host with a different key, the app shows a "Host identity changed" warning. The warning displays both the saved key fingerprint and the new one.

If you cancel, the app leaves your saved host unchanged. If you replace the host identity, the app removes all relay connections to the old key and clears the saved password. The app never sends a password saved for one daemon to another.

You will see this warning once after you reset Paseo on a host. If you did not reset that host, cancel the prompt. Someone could be trying to impersonate your host.

## Local daemon trust boundary

By default, the daemon binds to `127.0.0.1`. With no password configured, anything that can reach the daemon socket can control the daemon. Loopback is reachable by other users on the machine and by some forwarding tools.

The daemon supports an optional shared-secret password (set via `auth.password` in `config.json` or the `PASEO_PASSWORD` env var; stored bcrypt-hashed). WebSocket clients send the password in `hello`; the daemon sends no session data before admission. Direct connections still accept bearer headers and WebSocket bearer subprotocols for older clients. HTTP stays bearer-header based. Health (`GET /api/health`) and CORS preflight (`OPTIONS`) are exempt; `/api/files/download` uses download tokens. `/_internal/mcp/agents` requires an agent capability token or an owner credential, even without a configured password.

The CLI and desktop use a separate owner endpoint for the local daemon, published as `ownerEndpoint` in `$PASEO_HOME/paseo.pid`. A supervisor up to v0.21.6 that keeps running across an upgrade drops that field, so the worker also writes it to the mode `0600` `$PASEO_HOME/worker-owner-endpoint.json`; clients read it only while `paseo.pid` lacks `ownerEndpoint` and the record names the same supervisor PID and server ID, was written during the current boot, and its worker PID is still in use. On Unix, the daemon creates a mode `0600` socket inside a `0700` user-owned runtime directory (`$XDG_RUNTIME_DIR/paseo/` or `os.tmpdir()/paseo-<uid>/`). On Windows, it creates a fresh per-run 128-bit random named pipe using Node/libuv's default pipe DACL (`readableAll: false`, `writableAll: false`), which grants Full Control only to the current user, `Administrators`, and `SYSTEM` and denies write/connect access (`ERROR_ACCESS_DENIED`) from other local users; the random pipe name prevents pre-startup squatting and the server never writes bytes before receiving a client request. Processes with access to this endpoint have owner permissions without the daemon password. Keep the home private and never forward this endpoint.

The configured password applies to network connections including localhost, browser sessions, explicit CLI network targets and reverse proxies. Relay encryption is independent of password admission. The daemon no longer accepts a local credential file token.

Connected clients act with the permissions of the daemon user. Through the daemon file API, a client can access any regular file the daemon user can read outside `$PASEO_HOME`. Workspace paths are a UI convenience, so they do not restrict which files a client can open.

To protect daemon secrets, the file API refuses secret files inside `$PASEO_HOME` for every client, including owners. This blocks reads, writes, directory listings, watches, downloads, and path suggestions for legacy `local-credential` files, `daemon-keypair.json`, `hub-relationship.json`, `hub-credentials.json`, `hosts.json`, and `terminal-worker/`. The daemon resolves `..` and symlinks before checking the path, so it also refuses links from a workspace into those files.

Clients with owner permissions (`daemon.manage` and `access.manage`) can still access non-secret files inside `$PASEO_HOME`, such as `config.json` and `daemon.log`. For scoped clients without those permissions, the file API refuses all of `$PASEO_HOME` except five user-content folders:

- The managed worktrees folder (`worktrees/`, or `worktrees.root` when it is inside `$PASEO_HOME`)
- `uploads/`
- `paseo-attachments/`
- `desktop-attachments/`
- `plans/`

This restriction applies only to client file requests. Every other file the daemon user can read remains accessible. Coding agents and terminals run as the daemon user and can still read `$PASEO_HOME` directly.

When Fulcra checks out a change request from a different repository, it does not run that workspace's `paseo.json` setup, automatic terminals, named scripts, or teardown until you explicitly run setup for that workspace. The decision lasts for the workspace and does not re-prompt after new commits. Same-repository changes, ordinary branches, local workspaces, agent launches, terminals, explicit shell commands, and metadata-generation instructions are outside this gate.

If you expose the daemon beyond loopback, such as by binding to `0.0.0.0`, forwarding it through a tunnel or reverse proxy, or publishing it from a Docker container, you are responsible for restricting and securing that access. Setting a password is strongly recommended in that case.

The included Dockerfile runs the daemon and agents as the non-root
compatibility user `paseo` when you build that image. No official Fulcra registry
image is advertised for this source-only release. Mounted workspaces and
credentials remain available to code run inside the container.

For remote access, use the relay connection. It is the supported path for reaching the daemon off-machine, and it adds end-to-end encryption plus a pairing handshake before commands are accepted.

Host header validation and CORS origin checks are defense-in-depth controls for localhost exposure. They help block DNS rebinding and browser-based attacks, but they do not replace network isolation.

## DNS rebinding protection

CORS is not a complete security boundary. It controls which browser origins can make requests, but does not prevent a malicious website from resolving its domain to your local machine (DNS rebinding).

Fulcra validates the `Host` header on every HTTP request and every WebSocket upgrade against an allowlist (Vite-style semantics). By default, only `localhost`, `*.localhost`, and any literal IP address (IPv4 or IPv6) are accepted. Additional hostnames can be configured via `hostnames` in `config.json` or the `PASEO_HOSTNAMES` env var (comma-separated; entries beginning with `.` match a domain and its subdomains; the value `true` disables the allowlist entirely). Requests with unrecognized hosts are rejected with `403 Host not allowed`.

## HTML file preview

Previewing an `.html` file in the file pane renders it as a page, so markup an agent wrote — or markup that arrived with a repo you cloned — executes when you open it. The preview is built to contain that, not to trust it.

<<<<<<< HEAD
The document loads with an opaque origin and a policy that permits inline script and style and refuses everything else: no remote script, font, image, or media; no `fetch`, XHR, WebSocket, or beacon; no form posts; no plugins; no nested frames. It has no access to Fulcra's DOM, and storage and cookie APIs throw inside it rather than returning anything. It cannot navigate the top window, and it cannot open popups. It cannot read any file but itself.
=======
The document loads with an opaque origin and a policy that permits inline script and style and refuses everything else: no remote script, font, image, or media; no `fetch`, XHR, WebSocket, or beacon; no form posts; no plugins; no nested frames. It has no access to Paseo's DOM, `localStorage` and `sessionStorage` are an in-memory stand-in that is never saved and never shared with Paseo or another document, and cookie APIs throw. The same stand-in and policy apply to every sandboxed HTML document Paseo renders, including plugin HTML frames, not only the file preview. It cannot navigate the top window, and it cannot open popups. It cannot read any file but itself.
>>>>>>> refs/remotes/upstream/tags/v0.22.4

One gap remains on web and desktop: a sandboxed document may navigate _itself_, and no CSP directive in current browsers prevents that. `navigate-to` was dropped from CSP Level 3 and is not enforced, and `<meta http-equiv="refresh">` needs no script at all. A hostile page can therefore reach a server by navigating away, carrying data available inside the preview, such as its own contents, browser and device properties, user input inside the page, and your IP address. It cannot read Fulcra, another file, storage, or cookies.

Native builds narrow this gap rather than closing it outright. The WebView refuses every navigation after the initial document, but that decision is made in the app's JavaScript, and on Android the WebView falls back to allowing a navigation when the decision doesn't come back in time. Treat it as a strong mitigation, not a guarantee: if the JS thread is stalled at the moment a page navigates, the same leak is possible there too.

If you don't trust a page, read it in `Source`, which executes nothing. Source is available as an editable view on supported web hosts and a read-only view everywhere else.

## Agent authentication

Fulcra uses installed provider CLIs and their authentication. Accounts & Defaults also manages pooled Claude/Codex accounts on the host: Claude credentials are held in Fulcra-owned Keychain items and supplied to the CLI environment; Codex uses account-specific authentication state. Client account-management views are not a credential export. Same-user processes are trusted, and agents execute in the host user context.

**Codex Full Access runs commands without approval prompts. Fulcra cannot pre-check credential access, destructive Git actions or publishing in this mode.** The accepted v0.2.0 native Codex limitation does not waive Claude approvals, host-sync authorization or future-release requirements. See [permissions and trust](README.md#permissions-and-trust).

## Forge host trust

Fulcra only talks to a forge host that is either a known cloud host or one the forge CLI is already authenticated to. It never probes or routes credentials to an unauthenticated, remote-derived host.

## Mobile push notifications

Mobile push notifications are sent directly from the daemon to Expo (`exp.host`), which delivers them through Apple Push Notification service (APNs) or Google Firebase Cloud Messaging (FCM). They do not travel through the end-to-end encrypted relay, and their contents are visible to Expo and Apple or Google push servers.

By default, push notifications include short previews: permission tool details, terminal names and paths, plugin notification text, and, when enabled, assistant message snippets. Desktop and web notifications stay local over the end-to-end encrypted WebSocket connection, and F-Droid builds exclude push notification services.

Enable **Settings → Notifications → Hide notification previews** on mobile to strip previews, paths, and extra payload data on the daemon before sending. With this setting enabled, push servers receive only generic alerts (such as `Agent needs permission`) and routing identifiers (`serverId`, `agentId`, `terminalId`, `workspaceId`, `notificationId`, plus `pluginId` and the target `open` identifier such as `open.screenId` for plugin notifications). The daemon does the stripping, so an older daemon that does not support the setting still sends full previews; the app warns when a connected daemon is too old.

## Reporting vulnerabilities

Use the repository [Security tab](https://github.com/Subrising/fulcra/security) and its private vulnerability reporting option when enabled. If that option is unavailable, open a minimal [issue](https://github.com/Subrising/fulcra/issues) asking a maintainer for a private contact route, without disclosing the vulnerability, credentials or personal data. No Fulcra security email is advertised. Do not send fork-specific reports to upstream maintainers unless the issue also affects their project.
