// Keep one active write and one latest snapshot. Intermediate ping results can
// otherwise retain hundreds of full subscription snapshots in Promise closures.
export function createSnapshotWriter(write: (snapshot: string) => Promise<void>, onError: () => void) {
  let pending: string | null = null;
  let active: Promise<void> | null = null;
  async function drain() {
    while (pending !== null) {
      const snapshot = pending;
      pending = null;
      try { await write(snapshot); } catch { onError(); }
    }
  }
  function schedule(snapshot: string): Promise<void> {
      pending = snapshot;
      if (!active) active = drain().finally(() => {
        active = null;
        if (pending !== null) void schedule(pending);
      });
      return active;
  }
  return { schedule };
}
