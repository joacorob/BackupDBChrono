import { spawn } from "child_process";

// Common SSH/SCP options: no interactive prompts, non-fatal host key, short timeout.
const SSH_OPTS = [
  "-o", "BatchMode=yes",
  "-o", "StrictHostKeyChecking=no",
  "-o", "ConnectTimeout=15",
];

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { shell: false });
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} failed with code ${code}: ${stderr.trim()}`));
    });
  });
}

// Backs up a sqlite database using the `sqlite3` CLI `.backup` command, which
// produces a consistent snapshot even while the app is writing (handles WAL).
// For remote databases the snapshot is taken on the source host over SSH and
// copied back with scp; for local ones it runs directly.
export async function backupSqlite(db, destPath) {
  if (db.remote) {
    const remoteTmp = `/tmp/${db.name}-sqlite-snapshot-${process.pid}.db`;
    try {
      await run("ssh", [
        ...SSH_OPTS,
        db.remote,
        `sqlite3 '${db.path}' '.backup ${remoteTmp}'`,
      ]);
      await run("scp", [...SSH_OPTS, `${db.remote}:${remoteTmp}`, destPath]);
    } finally {
      // Best-effort cleanup of the snapshot on the source host.
      await run("ssh", [...SSH_OPTS, db.remote, `rm -f ${remoteTmp}`]).catch(() => {});
    }
  } else {
    await run("sqlite3", [db.path, `.backup ${destPath}`]);
  }
}
