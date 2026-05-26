import type { VoxLedgerApi } from "../main/preload";

declare global {
  interface Window {
    voxledger: VoxLedgerApi;
  }
}

export {};
