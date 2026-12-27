interface MemoryCacheEntry {
  data: any;
  expireAt: number;
}

const memoryCache = new Map<string, MemoryCacheEntry>();

function readFromLocalStorage(key: string): { data: any; expireAt?: number } | null {
  if (typeof localStorage === 'undefined') return null;

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'data' in parsed) {
      const expireAt = typeof parsed.expire === 'number' ? parsed.expire : undefined;
      if (expireAt !== undefined && Date.now() > expireAt) {
        localStorage.removeItem(key);
        return null;
      }
      return { data: parsed.data, expireAt };
    }
  } catch {
  }

  return null;
}

export class ClientCache {
  static async get(key: string): Promise<any | null> {
    const memoryCached = memoryCache.get(key);
    if (memoryCached) {
      if (Date.now() <= memoryCached.expireAt) {
        return memoryCached.data;
      }
      memoryCache.delete(key);
    }

    const localCached = readFromLocalStorage(key);
    if (localCached) {
      const expireAt = localCached.expireAt ?? Date.now() + 60 * 1000;
      memoryCache.set(key, { data: localCached.data, expireAt });
      return localCached.data;
    }

    try {
      const response = await fetch(`/api/cache?key=${encodeURIComponent(key)}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      if (result.data !== null && result.data !== undefined) {
        memoryCache.set(key, { data: result.data, expireAt: Date.now() + 60 * 1000 });
      }
      return result.data;
    } catch (error) {
      console.error('获取缓存失败:', error);
      return null;
    }
  }

  static async set(key: string, data: any, expireSeconds?: number): Promise<void> {
    const expireAt = expireSeconds
      ? Date.now() + expireSeconds * 1000
      : Date.now() + 60 * 1000;

    memoryCache.set(key, { data, expireAt });

    if (expireSeconds && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            data,
            expire: expireAt,
            created: Date.now(),
          })
        );
      } catch {
      }
    }

    fetch('/api/cache', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key, data, expireSeconds }),
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
      })
      .catch((error) => {
        console.error('设置缓存失败:', error);
      });
  }

  static async delete(key: string): Promise<void> {
    memoryCache.delete(key);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(key);
      } catch {
      }
    }

    try {
      const response = await fetch(`/api/cache?key=${encodeURIComponent(key)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('删除缓存失败:', error);
      throw error;
    }
  }

  static async clearExpired(prefix?: string): Promise<void> {
    try {
      const url = prefix ? `/api/cache?prefix=${encodeURIComponent(prefix)}` : '/api/cache';
      const response = await fetch(url, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('清理过期缓存失败:', error);
      throw error;
    }
  }
}
