// Daily copy of the SQLite database, compressed. Backups hold the same personal data as the database, so treat them the same way.
import { createReadStream, createWriteStream, existsSync, readdirSync, renameSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";

export const BACKUP_NAME = /^steamvaluechecker-\d{4}-\d{2}-\d{2}\.db(\.gz)?$/;
const drop = f => { try { unlinkSync(f); } catch { /* not there */ } };

/** Compresses a file next to itself and removes the original. The .part name keeps a half-written one from looking like a backup. */
async function squeeze(file) {
    const part = `${file}.gz.part`;
    try { await pipeline(createReadStream(file), createGzip({ level: 6 }), createWriteStream(part)); renameSync(part, `${file}.gz`); drop(file); return `${file}.gz`; }
    catch (err) { drop(part); throw err; }
}

/** Writes today's backup if there is not one yet, then deletes the oldest beyond `keep`. */
export async function runBackup({ db, dir, keep = 7, now = () => Date.now() }) {
    const day = new Date(now()).toISOString().slice(0, 10);
    const file = join(dir, `steamvaluechecker-${day}.db`);
    if (existsSync(`${file}.gz`)) return { skipped: true, file: `${file}.gz` };
    const raw = `${file}.new`;
    drop(raw); drop(`${raw}.gz.part`);
    let made;
    try {
        db.backupTo(raw);
        // Page buttons on old messages can be rebuilt by asking again, and they're a third of the file.
        const copy = new DatabaseSync(raw);
        try { copy.exec("DELETE FROM pager; VACUUM"); } catch { /* an older file without it */ } finally { copy.close(); }
        renameSync(raw, file); made = await squeeze(file);
    } catch (err) { drop(raw); throw err; }
    const names = () => readdirSync(dir).filter(n => BACKUP_NAME.test(n)).sort();
    // Copies from before backups were compressed.
    for (const n of names().filter(n => n.endsWith(".db"))) { try { await squeeze(join(dir, n)); } catch { /* it stays as it is */ } }
    const old = names();
    let removed = 0;
    while (old.length > Math.max(1, keep)) { drop(join(dir, old.shift())); removed++; }
    return { skipped: false, file: made, removed };
}
