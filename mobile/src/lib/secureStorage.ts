import * as SecureStore from 'expo-secure-store';

const CHUNK_SIZE = 1800; // Under expo-secure-store 2048-byte limit
const MANIFEST_PREFIX = '@@chunked:';

interface ChunkManifest {
  count: number;
}

export const LargeSecureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    try {
      const manifestOrValue = await SecureStore.getItemAsync(key);
      if (!manifestOrValue) {
        return null;
      }

      if (manifestOrValue.startsWith(MANIFEST_PREFIX)) {
        const manifestJson = manifestOrValue.slice(MANIFEST_PREFIX.length);
        const manifest = JSON.parse(manifestJson) as ChunkManifest;

        const chunks: string[] = [];
        for (let i = 0; i < manifest.count; i++) {
          const chunk = await SecureStore.getItemAsync(`${key}_chunk_${i}`);
          if (chunk === null) {
            return null;
          }
          chunks.push(chunk);
        }

        return chunks.join('');
      }

      return manifestOrValue;
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      // First clean up any prior chunked items if they existed
      await this.cleanupChunks(key);

      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(key, value);
        return;
      }

      const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        const chunk = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await SecureStore.setItemAsync(`${key}_chunk_${i}`, chunk);
      }

      const manifest: ChunkManifest = { count: totalChunks };
      await SecureStore.setItemAsync(key, `${MANIFEST_PREFIX}${JSON.stringify(manifest)}`);
    } catch (error) {
      console.error(`Failed to securely save item for key: ${key}`, error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await this.cleanupChunks(key);
      await SecureStore.deleteItemAsync(key);
    } catch (error) {
      console.error(`Failed to securely delete item for key: ${key}`, error);
    }
  },

  async cleanupChunks(key: string): Promise<void> {
    try {
      const existing = await SecureStore.getItemAsync(key);
      if (existing && existing.startsWith(MANIFEST_PREFIX)) {
        const manifestJson = existing.slice(MANIFEST_PREFIX.length);
        const manifest = JSON.parse(manifestJson) as ChunkManifest;
        for (let i = 0; i < manifest.count; i++) {
          await SecureStore.deleteItemAsync(`${key}_chunk_${i}`);
        }
      }
    } catch {
      // Ignore cleanup error if chunks do not exist
    }
  },
};
