// One Discord Gateway session per bot token. Redis holds the leader so two
// Railway replicas cannot open duplicate sessions. Tests inject a memory store.

export const DISCORD_GATEWAY_LOCK_KEY = "yed:discord-gateway:leader";
export const DISCORD_GATEWAY_LOCK_TTL_MS = 30_000;
export const DISCORD_GATEWAY_LOCK_REFRESH_MS = 10_000;

export type DiscordGatewayLockStore = {
  acquire: (owner: string, ttlMs: number) => Promise<boolean>;
  refresh: (owner: string, ttlMs: number) => Promise<boolean>;
  release: (owner: string) => Promise<void>;
};

export function createMemoryDiscordGatewayLockStore(
  now: () => number = Date.now
): DiscordGatewayLockStore {
  let holder: { expiresAt: number; owner: string } | null = null;

  const current = () => {
    if (holder && holder.expiresAt <= now()) {
      holder = null;
    }
    return holder;
  };

  return {
    acquire(owner, ttlMs) {
      const existing = current();
      if (existing && existing.owner !== owner) {
        return Promise.resolve(false);
      }
      holder = { expiresAt: now() + ttlMs, owner };
      return Promise.resolve(true);
    },
    refresh(owner, ttlMs) {
      const existing = current();
      if (!existing || existing.owner !== owner) {
        return Promise.resolve(false);
      }
      holder = { expiresAt: now() + ttlMs, owner };
      return Promise.resolve(true);
    },
    release(owner) {
      const existing = current();
      if (existing?.owner === owner) {
        holder = null;
      }
      return Promise.resolve();
    },
  };
}
