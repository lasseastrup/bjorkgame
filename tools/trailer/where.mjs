// Where things are. Everything that is made on the way to the film (a few gigabytes) is kept in WORK: TRAILER=/some/big/disk, or
// a folder in the system's own temporary place.
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, "../.."), WORK = process.env.TRAILER ?? join(tmpdir(), "pote-trailer");
export const PYTHON = process.env.PYTHON ?? "python3";
/** The edit list: which picture of which shot is seen when (see edit.py). */
export const EDIT = JSON.parse(execFileSync(PYTHON, [join(HERE, "edit.py"), "--json"], { maxBuffer: 1e8 }).toString());
