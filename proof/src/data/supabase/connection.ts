/**
 * Whether the server answered the last request. Fed by networkFetch, read by
 * the app through DataStore.isOnline / subscribeToConnection. Starts online:
 * nothing failed yet.
 */
export class Connection {
  private online = true;
  private readonly listeners = new Set<(online: boolean) => void>();

  isOnline(): boolean {
    return this.online;
  }

  /** Listeners hear only changes, not every request. */
  report(online: boolean): void {
    if (online === this.online) return;
    this.online = online;
    for (const listener of [...this.listeners]) listener(online);
  }

  subscribe(listener: (online: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
