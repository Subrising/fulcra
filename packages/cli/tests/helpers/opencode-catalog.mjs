// The daemon invokes the configured OpenCode command for version and catalog discovery.
import { createServer } from "node:http";

if (process.argv[2] === "--version") {
  console.log("1.19.6");
} else {
  const [, , command, flag, port] = process.argv;
  if (command !== "serve" || flag !== "--port") throw new Error("Unexpected OpenCode command");
  const catalog = {
    connected: ["opencode", "local"],
    all: [
      { id: "opencode", name: "OpenCode", models: { shared: { name: "Shared" } } },
      { id: "local", name: "Local", models: { shared: { name: "Shared" } } },
    ],
  };
  createServer((request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    if (path === "/provider" || path === "/agent") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify(path === "/provider" ? catalog : []));
    } else {
      response.writeHead(404).end();
    }
  }).listen(Number(port), "127.0.0.1", () => console.log("listening on 127.0.0.1:" + port));
}
