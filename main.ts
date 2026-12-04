// STARWARD ATLAS — hand-in program.
//
// What this file does, in plain words: it takes the finished game (game/)
// and its screenshots (screenshots/) out of this repository, lays them down
// in the grader's output directory, and asks the kit library to write the
// dossier.json that describes them. Nothing else. It never touches the
// network, never reads an environment secret, and writes the exact same
// bytes every time it runs, so the grader's two runs agree.
//
// Run it locally like this:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// In the grader MAKEFUN_OUTPUT_DIR is unset and the output directory is
// /output. Node 22 (or newer) runs this file as-is: standard library only,
// no install, no build step.

import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// ---------------------------------------------------------------------------
// The caps the bounty hands to buildDossier. They mirror the gate's own
// limits: at most 160 KiB of source text in the dossier, at most 4
// screenshots of 256 KiB each, at most 993 game entries totalling 48 MiB,
// and no game path longer than 1,000 UTF-8 bytes. Passing them here means
// this program refuses exactly where the scorer would refuse.
// ---------------------------------------------------------------------------
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1000,
} as const;

// The two trees this entry hands in, relative to the repository root.
const HANDED_IN = ['game', 'screenshots'] as const;

// Where the grader wants the output when nothing else is said.
const GRADER_OUTPUT_DIR = '/output';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// The folder this file lives in is the repository root: main.ts sits there.
function repositoryRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

// The output directory: MAKEFUN_OUTPUT_DIR when set (local runs), /output
// in the grader. A relative value is read against the current directory.
function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv !== undefined && fromEnv.trim() !== '') {
    return resolve(fromEnv);
  }
  return GRADER_OUTPUT_DIR;
}

// Empty a directory's contents without removing the directory itself:
// in the grader the output directory is a mount point this program may
// not remove, rename or chmod, so only the entries inside it go. An
// entry left by an earlier run may be read-only (the repository is
// read-only in the grader, and the copies inherit its modes), so give
// each entry plain modes before removing it.
function freshDirectory(path: string): void {
  mkdirSync(path, { recursive: true });
  for (const name of readdirSync(path)) {
    const child = join(path, name);
    plainModes(child);
    rmSync(child, { recursive: true, force: true });
  }
}

// Give a tree ordinary modes: every file 0644, every directory 0755.
// Copies inherit the repository's read-only modes, and the gate wants
// the handed-in files readable by anyone; a later run also needs the
// directories writable to clear them again.
function plainModes(path: string): void {
  const st = lstatSync(path);
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) plainModes(join(path, name));
    chmodSync(path, 0o755);
  } else {
    chmodSync(path, 0o644);
  }
}

// Count every file and directory under a path, for the summary line.
function tallyEntries(path: string): number {
  let total = 1;
  for (const name of readdirSync(path)) {
    const child = join(path, name);
    total += statSync(child).isDirectory() ? tallyEntries(child) : 1;
  }
  return total;
}

// ---------------------------------------------------------------------------
// The hand-in itself
// ---------------------------------------------------------------------------

function handIn(repo: string, outDir: string): { dossierBytes: number; gameEntries: number; shotCount: number } {
  // 1. The source trees must be there, and must be plain directories.
  for (const tree of HANDED_IN) {
    const source = join(repo, tree);
    if (!existsSync(source) || !statSync(source).isDirectory()) {
      throw new Error(`hand-in: ${tree}/ is missing from the repository at ${repo}`);
    }
  }

  // 2. Start from a clean output directory.
  freshDirectory(outDir);

  // 3. Mirror each tree into the output directory. cpSync follows the
  //    entries as they are; a symlink would be refused by the dossier
  //    builder, so check first and fail loudly instead of silently
  //    copying a link's target.
  for (const tree of HANDED_IN) {
    const source = join(repo, tree);
    const target = join(outDir, tree);
    const queue: string[] = [source];
    while (queue.length > 0) {
      const current = queue.pop() as string;
      for (const name of readdirSync(current)) {
        const child = join(current, name);
        if (lstatSync(child).isSymbolicLink()) {
          throw new Error(`hand-in: ${child} is a symlink; the gate only takes plain files`);
        }
        if (statSync(child).isDirectory()) queue.push(child);
      }
    }
    cpSync(source, target, { recursive: true });
    // The copies carry the repository's read-only modes; the gate
    // wants every handed-in file 0644 and every directory 0755.
    plainModes(target);
  }

  // 4. Build the dossier from the output directory, twice, and demand the
  //    two builds agree byte for byte — the grader runs this program twice
  //    and the two runs must write the same bytes.
  const firstBuild = buildDossier(outDir, DOSSIER_CAPS);
  const secondBuild = buildDossier(outDir, DOSSIER_CAPS);
  if (!Buffer.from(firstBuild).equals(Buffer.from(secondBuild))) {
    throw new Error('hand-in: buildDossier is not deterministic; refusing to write a dossier');
  }

  // 5. Write the dossier next to the trees it describes.
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, firstBuild);
  chmodSync(dossierPath, 0o644);

  return {
    dossierBytes: firstBuild.byteLength,
    gameEntries: summaryGameEntries(outDir),
    shotCount: readdirSync(join(outDir, 'screenshots')).filter((name) => !name.startsWith('.')).length,
  };
}

function summaryGameEntries(outDir: string): number {
  return tallyEntries(join(outDir, 'game'));
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function main(): void {
  const repo = repositoryRoot();
  const outDir = outputDirectory();
  const summary = handIn(repo, outDir);

  // A short, human-readable confirmation. The dossier itself carries the
  // full record; this is only so a person running the program sees that
  // it worked and what it handed in.
  const dossier = JSON.parse(readFileSync(join(outDir, 'dossier.json'), 'utf8')) as {
    schema?: unknown;
  };
  console.log(
    `STARWARD ATLAS handed in: ${summary.gameEntries} game entries, ` +
      `${summary.shotCount} screenshots, dossier ${summary.dossierBytes} bytes ` +
      `(${String(dossier.schema ?? 'no schema')}) -> ${outDir}`,
  );
}

try {
  main();
} catch (error) {
  console.error(`hand-in failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
