import { useQuery } from '@tanstack/react-query'
import { getMe } from '../api/auth.ts'

export function useAccount() {
  return useQuery({
    queryKey: ['account', 'me'],
    queryFn: getMe,
    staleTime: 5 * 60 * 1000,
  })
}
