/**
 * Collect signed Tauri updater bundles and public installers, then write
 * latest.json + SHA256SUMS.txt for the in-app updater.
 * Usage: node scripts/prepare-desktop-release.mjs <artifact-root> <output-root>
 *
 * Artifact dirs (optional except Windows):
 *   connect-desktop-windows-x64
 *   connect-desktop-macos-arm64
 *   connect-desktop-macos-x64
 *   connect-desktop-linux-x64
 */
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const [artifactRoot, outputRoot] = process.argv.slice(2);
if (!artifactRoot || !outputRoot) {
  throw new Error(
    "Usage: node scripts/prepare-desktop-release.mjs <artifact-root> <output-root>",
  );
}

const tag = process.env.GITHUB_REF_NAME;
const version = tag?.match(/^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/)?.[1];
if (!version) {
  throw new Error(
    "Release tags must use vMAJOR.MINOR.PATCH (optionally with a prerelease suffix).",
  );
}

const config = JSON.parse(await readFile("src-tauri/tauri.conf.json", "utf8"));
if (config.version !== version) {
  throw new Error(
    `Release tag v${version} does not match app version ${config.version}.`,
  );
}

async function listFiles(directory) {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(
      entries.map(async (entry) => {
        const filePath = path.join(directory, entry.name);
        return entry.isDirectory() ? listFiles(filePath) : [filePath];
      }),
    );
    return nested.flat();
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
}

function exactlyOne(files, predicate, description) {
  const matches = files.filter((file) => predicate(path.basename(file)));
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${description}, found ${matches.length}.`);
  }
  return matches[0];
}

async function readSignature(filePath) {
  try {
    await access(filePath);
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(`Missing updater signature ${path.basename(filePath)}.`);
    }
    throw error;
  }
  const signature = (await readFile(filePath, "utf8")).trim();
  if (!signature) throw new Error(`Updater signature ${path.basename(filePath)} is empty.`);
  return signature;
}

async function sha256(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

async function copyInstaller(files, predicate, description, name) {
  const source = exactlyOne(files, predicate, description);
  const destination = path.join(outputRoot, name);
  await copyFile(source, destination);
  return { source, destination, name };
}

async function copyUpdaterBundle(files, predicate, description, name) {
  const source = exactlyOne(files, predicate, description);
  const signature = await readSignature(`${source}.sig`);
  const destination = path.join(outputRoot, name);
  const signatureName = `${name}.sig`;
  await copyFile(source, destination);
  await writeFile(path.join(outputRoot, signatureName), `${signature}\n`);
  return { signature, source, destination, name, signatureName };
}

async function changelogNotes() {
  try {
    const changelog = await readFile("CHANGELOG.md", "utf8");
    const heading = new RegExp(
      `^## ${version.replaceAll(".", "\\.")}\\s*$`,
      "m",
    ).exec(changelog);
    if (!heading) return "";
    const rest = changelog.slice(heading.index + heading[0].length);
    const next = rest.search(/^## /m);
    return (next === -1 ? rest : rest.slice(0, next)).trim();
  } catch (error) {
    if (error?.code === "ENOENT") return "";
    throw error;
  }
}

await mkdir(outputRoot, { recursive: true });

const windowsFiles = await listFiles(path.join(artifactRoot, "connect-desktop-windows-x64"));
const macosArm64Files = await listFiles(path.join(artifactRoot, "connect-desktop-macos-arm64"));
const macosX64Files = await listFiles(path.join(artifactRoot, "connect-desktop-macos-x64"));
const linuxFiles = await listFiles(path.join(artifactRoot, "connect-desktop-linux-x64"));

if (windowsFiles.length === 0) {
  throw new Error("Missing Windows artifacts (connect-desktop-windows-x64).");
}

const releaseAssets = [];
const updaterPlatforms = {};

const windowsInstallerName = `EKD-Connect_${version}_x64-setup.exe`;
const windowsUpdater = await copyUpdaterBundle(
  windowsFiles,
  (name) => name.toLowerCase().endsWith(".exe") && !name.toLowerCase().endsWith(".sig"),
  "Windows NSIS updater bundle",
  windowsInstallerName,
);
updaterPlatforms["windows-x86_64"] = {
  signature: windowsUpdater.signature,
  url: windowsInstallerName,
};
releaseAssets.push(windowsInstallerName, windowsUpdater.signatureName);

for (const [architecture, files, platformKey] of [
  ["arm64", macosArm64Files, "darwin-aarch64"],
  ["x64", macosX64Files, "darwin-x86_64"],
]) {
  if (files.length === 0) continue;
  const installerName = `EKD-Connect_${version}_${architecture}.dmg`;
  const dmgs = files.filter((f) => path.basename(f).toLowerCase().endsWith(".dmg"));
  if (dmgs.length === 1) {
    await copyInstaller(
      files,
      (name) => name.toLowerCase().endsWith(".dmg"),
      `macOS ${architecture} disk image`,
      installerName,
    );
    releaseAssets.push(installerName);
  }
  const tars = files.filter((f) =>
    path.basename(f).toLowerCase().endsWith(".app.tar.gz"),
  );
  if (tars.length === 1) {
    const updaterName = `EKD-Connect_${version}_${architecture}.app.tar.gz`;
    const updater = await copyUpdaterBundle(
      files,
      (name) => name.toLowerCase().endsWith(".app.tar.gz"),
      `macOS ${architecture} updater bundle`,
      updaterName,
    );
    updaterPlatforms[platformKey] = {
      signature: updater.signature,
      url: updaterName,
    };
    releaseAssets.push(updaterName, updater.signatureName);
  }
}

if (linuxFiles.length > 0) {
  const linuxAppImageName = `EKD-Connect_${version}_x64.AppImage`;
  const linuxAppImage = await copyUpdaterBundle(
    linuxFiles,
    (name) => name.toLowerCase().endsWith(".appimage"),
    "Linux x64 AppImage updater bundle",
    linuxAppImageName,
  );
  updaterPlatforms["linux-x86_64"] = {
    signature: linuxAppImage.signature,
    url: linuxAppImageName,
  };
  releaseAssets.push(linuxAppImageName, linuxAppImage.signatureName);
}

const notes =
  (await changelogNotes()) ||
  `EKD Connect Desktop ${version} is available. See the release page for details.`;
const repository = process.env.GITHUB_REPOSITORY || "ekdekdekd/connect-desktop";
const releaseUrl = (name) =>
  `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;
const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: Object.fromEntries(
    Object.entries(updaterPlatforms).map(([platform, artifact]) => [
      platform,
      {
        signature: artifact.signature,
        url: releaseUrl(artifact.url),
      },
    ]),
  ),
};
await writeFile(
  path.join(outputRoot, "latest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
releaseAssets.push("latest.json");

const checksums = [];
for (const name of [...new Set(releaseAssets)].sort()) {
  checksums.push(`${await sha256(path.join(outputRoot, name))}  ${name}`);
}
await writeFile(path.join(outputRoot, "SHA256SUMS.txt"), `${checksums.join("\n")}\n`);
releaseAssets.push("SHA256SUMS.txt");

const releaseNotes = `# EKD Connect Desktop ${tag}

## Downloads

- **Windows x64** — NSIS installer: \`${windowsInstallerName}\`
${updaterPlatforms["darwin-aarch64"] ? `- **macOS Apple Silicon** — DMG / updater archive when published\n` : ""}${updaterPlatforms["darwin-x86_64"] ? `- **macOS Intel** — DMG / updater archive when published\n` : ""}${updaterPlatforms["linux-x86_64"] ? `- **Linux x64** — AppImage when published\n` : ""}
## In-app updates

Installed builds check \`latest.json\` on GitHub Releases and install signed packages via the Tauri updater. Compare digests with \`SHA256SUMS.txt\`.

## Verify

\`\`\`powershell
Get-FileHash .\\${windowsInstallerName} -Algorithm SHA256
\`\`\`
`;
await writeFile(
  path.join(path.dirname(path.resolve(outputRoot)), "RELEASE_NOTES.md"),
  releaseNotes,
);

console.log(
  `Prepared ${releaseAssets.length} release assets; platforms=${Object.keys(updaterPlatforms).join(",")}`,
);
