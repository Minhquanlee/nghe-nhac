import * as Network from 'expo-network';
import { create } from 'zustand';

interface NetworkState {
  isOnline: boolean;
  isWifi: boolean;
}

export const useNetworkStore = create<NetworkState>()(() => ({ isOnline: true, isWifi: false }));

function update({ isConnected, type }: Network.NetworkState): void {
  useNetworkStore.setState({
    // When unknown, assume there is a connection: a request will tell.
    isOnline: isConnected !== false,
    isWifi: type === Network.NetworkStateType.WIFI || type === Network.NetworkStateType.ETHERNET,
  });
}

/** Keeps the store up to date. Call once at startup. */
export function startNetworkWatch(): void {
  Network.getNetworkStateAsync().then(update, () => undefined);
  Network.addNetworkStateListener(update);
}
