export interface QueueEntry {
  socketId: string;
  sessionId: string;
  userId: string | null;
  name: string;
  rating: number;
  queueKey: string; // e.g. 'blitz:3+0' or 'fog:5+0' or '4player:ffa'
  joinedAt: number;
}

export class MatchmakingQueue {
  private queues = new Map<string, QueueEntry[]>();

  enqueue(entry: QueueEntry): void {
    this.removeBySocket(entry.socketId);
    const list = this.queues.get(entry.queueKey) ?? [];
    // Prevent duplicate sessionId in same queue
    const filtered = list.filter((e) => e.sessionId !== entry.sessionId);
    filtered.push(entry);
    this.queues.set(entry.queueKey, filtered);
  }

  removeBySocket(socketId: string): void {
    for (const [key, list] of this.queues.entries()) {
      const next = list.filter((e) => e.socketId !== socketId);
      if (next.length !== list.length) {
        this.queues.set(key, next);
      }
    }
  }

  getAllowedWindow(joinedAt: number, now: number): number {
    const waitSeconds = Math.max(0, Math.floor((now - joinedAt) / 1000));
    const steps = Math.floor(waitSeconds / 5);
    return Math.min(300, 50 + steps * 50);
  }

  /**
   * Atomically pops compatible 2-player pairs for a queue key.
   */
  popMatches(queueKey: string, now = Date.now()): Array<[QueueEntry, QueueEntry]> {
    const list = this.queues.get(queueKey);
    if (!list || list.length < 2) return [];

    const matchedIds = new Set<string>();
    const pairs: Array<[QueueEntry, QueueEntry]> = [];

    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (matchedIds.has(a.socketId)) continue;
      const winA = this.getAllowedWindow(a.joinedAt, now);

      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (matchedIds.has(b.socketId)) continue;
        const winB = this.getAllowedWindow(b.joinedAt, now);
        const diff = Math.abs(a.rating - b.rating);
        if (diff <= Math.max(winA, winB)) {
          matchedIds.add(a.socketId);
          matchedIds.add(b.socketId);
          pairs.push([a, b]);
          break;
        }
      }
    }

    if (matchedIds.size > 0) {
      this.queues.set(
        queueKey,
        list.filter((e) => !matchedIds.has(e.socketId)),
      );
    }

    return pairs;
  }

  /**
   * Atomically pops 4-player groups for 4-player chess queues.
   */
  popFourPlayerMatches(queueKey: string): Array<QueueEntry[]> {
    const list = this.queues.get(queueKey);
    if (!list || list.length < 4) return [];

    const groups: Array<QueueEntry[]> = [];
    while (list.length >= 4) {
      groups.push(list.splice(0, 4));
    }
    this.queues.set(queueKey, list);
    return groups;
  }

  getQueueSize(queueKey: string): number {
    return this.queues.get(queueKey)?.length ?? 0;
  }
}
