import { execFileSync, spawn } from "node:child_process";

const metadata = JSON.parse(process.env.DOCKER_METADATA || "{}");
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const variant = process.env.APP_BUILD_TARGET;
if (!/^[a-f0-9]{40}$/.test(commit) || !["web", "staging-web"].includes(variant))
  throw new Error("Invalid web build identity");
const args = { APP_BUILD_COMMIT: commit, APP_BUILD_TARGET: variant };
for (const line of (process.env.WEB_BUILD_ARGS || "").split("\n")) {
  const index = line.indexOf("=");
  if (index > 0) args[line.slice(0, index)] = line.slice(index + 1);
}
const cacheFrom = (process.env.WEB_CACHE_FROM || "")
  .split("\n")
  .filter(Boolean)
  .map((ref) => ({ type: "registry", ref }));
const shared = {
  context: ".",
  dockerfile: "Dockerfile.web",
  platforms: ["linux/amd64"],
  args,
  "cache-from": cacheFrom,
};
const runtime = {
  ...shared,
  target: "runtime",
  tags: metadata.tags,
  labels: metadata.labels,
  output: [{ type: "registry" }],
};
if (process.env.WEB_CACHE_TO)
  runtime["cache-to"] = [
    {
      type: "registry",
      ref: process.env.WEB_CACHE_TO,
      mode: "min",
      "image-manifest": true,
      "oci-mediatypes": true,
      "ignore-error": true,
    },
  ];
const bake = {
  group: { default: { targets: ["runtime", "maps"] } },
  target: {
    runtime,
    maps: {
      ...shared,
      target: "sourcemaps",
      output: [{ type: "local", dest: "target/faro-sourcemaps" }],
    },
  },
};
// Stream the build output as before, but keep a tail of it. On failure the
// tail is re-emitted as GitHub Actions error annotations, which are readable
// through the public check-runs API even when the full log needs sign-in.
// That keeps a failed fork build diagnosable without log screenshots.
const tail = [];
const remember = (chunk) => {
  for (const line of chunk.toString().split(/\r?\n/)) {
    if (line.trim()) tail.push(line);
  }
  if (tail.length > 400) tail.splice(0, tail.length - 400);
};
const child = spawn("docker", ["buildx", "bake", "--file", "-"], {
  stdio: ["pipe", "pipe", "pipe"],
});
child.stdout.on("data", (chunk) => {
  process.stdout.write(chunk);
  remember(chunk);
});
child.stderr.on("data", (chunk) => {
  process.stderr.write(chunk);
  remember(chunk);
});
child.stdin.end(JSON.stringify(bake));
const status = await new Promise((resolve) => {
  child.on("error", () => resolve(1));
  child.on("close", (code) => resolve(code ?? 1));
});
if (status !== 0) {
  if (process.env.GITHUB_ACTIONS === "true") {
    const escape = (line) =>
      line.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
    for (const line of tail.slice(-40)) {
      console.log(`::error title=web build tail::${escape(line.slice(0, 500))}`);
    }
  }
  process.exit(status);
}
