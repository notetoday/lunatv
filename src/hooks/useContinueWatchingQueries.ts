/* eslint-disable no-console */

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { playRecordsQueryOptions } from './usePlayRecordsQuery';
import { useWatchingUpdatesQuery as useWatchingUpdates } from './useWatchingUpdates';

/**
 * Fetch all play records sorted by save_time
 * Based on TanStack Query useQuery with event-driven invalidation
 */
export function useContinueWatchingQuery() {
  const query = useQuery(playRecordsQueryOptions);

  const data = useMemo(() => {
    if (!query.data) return [];
    return Object.entries(query.data)
      .map(([key, record]) => ({ ...record, key }))
      .sort((a, b) => b.save_time - a.save_time);
  }, [query.data]);

  return { ...query, data };
}

/**
 * Fetch watching updates (new episodes detection)
 * Uses the new TanStack Query implementation
 */
export function useWatchingUpdatesQuery(options?: { enabled?: boolean }) {
  return useWatchingUpdates(options);
}
