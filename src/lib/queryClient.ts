import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * Clears all cached private user queries on logout or account switch
 * to guarantee strict multi-user data isolation in memory.
 */
export function clearAllPrivateCaches(): void {
  queryClient.clear();
}
