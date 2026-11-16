import { useState, useEffect } from 'react';
import * as Network from 'expo-network';

export function useIsOffline(): boolean {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function checkNetwork() {
      try {
        const state = await Network.getNetworkStateAsync();
        if (mounted) {
          setIsOffline(!state.isConnected || state.isInternetReachable === false);
        }
      } catch {
        if (mounted) setIsOffline(false);
      }
    }

    void checkNetwork();
    const interval = setInterval(checkNetwork, 10_000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return isOffline;
}
