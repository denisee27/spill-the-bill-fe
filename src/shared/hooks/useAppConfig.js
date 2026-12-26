import { takeInitialData } from '../lib/initialData';
import { useQuery } from '@tanstack/react-query';
import { configApi, categoryApi } from '../api';

/**
 * Public app config: feature flags, fees, couriers, conditions, package presets,
 * media limits and offer rules. Cached for 10 minutes.
 */
export function useAppConfig() {
  const q = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 10 * 60_000 });
  return { config: q.data, ...q };
}

/** Category tree: [{ id, name, slug, children: [...] }]. */
export function useCategories() {
  const q = useQuery({ queryKey: ['categories'], queryFn: categoryApi.tree, staleTime: 30 * 60_000, initialData: () => takeInitialData('categories', 'tree') });
  return { categories: q.data ?? [], ...q };
}
