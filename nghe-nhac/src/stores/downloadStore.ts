import { create } from 'zustand';

interface DownloadState {
  /** Songs to download, in order. The first one is being downloaded. */
  queue: string[];
  /** Part of the first song downloaded so far, from 0 to 1. */
  fraction: number;
  /** Songs that could not be downloaded, with the reason. */
  failed: Record<string, string>;
}

export const NO_DOWNLOADS: DownloadState = { queue: [], fraction: 0, failed: {} };

export const useDownloadStore = create<DownloadState>()(() => NO_DOWNLOADS);
