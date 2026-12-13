// Builds the optional static export (GitHub Pages) into out/.
//
// The API routes under app/api need a server (OAuth cookies, token proxy),
// so they are moved aside for this build only and always restored, even on
// failure. In static mode the browser imports public repositories directly
// from api.github.com and the login button explains that OAuth needs the
// server version. The regular `npm run build` is untouched.
import { spawnSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = join(root, "app", "api");
const parkedDir = join(root, ".api-parked");
if (existsSync(parkedDir)) {
  console.error(
    ".api-parked já existe (build estático anterior interrompido?). " +
      "Confira app/api e remova .api-parked antes de tentar de novo.",
  );
  process.exit(1);
}
const parked = existsSync(apiDir);
if (parked) renameSync(apiDir, parkedDir);
try {
  const result = spawnSync(
    process.execPath,
    [join(root, "node_modules", "next", "dist", "bin", "next"), "build"],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        STATIC_EXPORT: "1",
        NEXT_PUBLIC_STATIC_EXPORT: "1",
        NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || "/codemood",
      },
    },
  );
  process.exitCode = result.status ?? 1;
} finally {
  if (parked) renameSync(parkedDir, apiDir);
}
