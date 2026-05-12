// src/api/queryClient.js
// Central React Query client config.
// keepPreviousData prevents blanking on filter changes.

import { QueryClient } from '@tanstack/react-query';

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,   // 30 seconds
            gcTime: 300_000,  // 5 minutes
            refetchOnWindowFocus: false,
            retry: 1,
        },
    },
});

export default queryClient;