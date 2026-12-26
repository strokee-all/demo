'use client';

import { useEffect, useState } from 'react';
import { investigationRepo } from '@/lib/storage';
import type { Investigation } from '@/lib/types';

/**
 * Pulls investigations scanned by the Chrome extension from /api/extension/scans
 * and merges any new ones into the local repository so they appear across
 * Dashboard, History, Reports, and Results pages automatically.
 */
export function useExtensionSync(onSynced?: () => void) {
  const [syncedScans, setSyncedScans] = useState<Investigation[]>([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/extension/scans')
      .then((res) => (res.ok ? res.json() : { scans: [] }))
      .then((data: { scans?: Investigation[] }) => {
        if (!active || !Array.isArray(data.scans)) return;
        setSyncedScans(data.scans);
        let addedAny = false;
        for (const scan of data.scans) {
          if (!investigationRepo.getById(scan.id)) {
            investigationRepo.save(scan);
            addedAny = true;
          }
        }
        if (addedAny && onSynced) {
          onSynced();
        }
      })
      .catch(() => {
        // Offline or network hiccup — local investigations still remain available
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshNow = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/extension/scans');
      if (!res.ok) return;
      const data = (await res.json()) as { scans?: Investigation[] };
      if (!Array.isArray(data.scans)) return;
      setSyncedScans(data.scans);
      for (const scan of data.scans) {
        if (!investigationRepo.getById(scan.id)) {
          investigationRepo.save(scan);
        }
      }
      if (onSynced) onSynced();
    } finally {
      setSyncing(false);
    }
  };

  return { syncedScans, syncing, refreshNow };
}
