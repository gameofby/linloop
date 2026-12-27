import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

if (process.platform === "darwin") {
  const revision = "9261227bbabc5b5e5758b61cf73bb6922df5361d"; // eudic-cli v0.0.7
  const targets = ["aarch64-apple-darwin", "x86_64-apple-darwin"];
  const binaries = targets.map(target => {
    const root = path.resolve("node_modules/.cache/eudic", revision, target);
    execFileSync("rustup", [
      "run", "1.90.0", "cargo", "install", "--locked",
      "--git", "https://github.com/gameofby/eudic-cli.git", "--rev", revision,
      "--target", target, "--root", root, "eudic",
    ], {
      stdio: "inherit",
      env: {
        ...process.env,
        MACOSX_DEPLOYMENT_TARGET: "14.0",
        // Rust 1.90 strips loadable libraries incorrectly on macOS 27.
        CARGO_PROFILE_RELEASE_STRIP: "none",
      },
    });
    return path.join(root, "bin/eudic");
  });
  mkdirSync("compiled/native", { recursive: true });
  const output = "compiled/native/eudic";
  execFileSync("xcrun", ["lipo", "-create", ...binaries, "-output", output], { stdio: "inherit" });
  execFileSync("codesign", ["--force", "--sign", "-", output], { stdio: "inherit" });
}
