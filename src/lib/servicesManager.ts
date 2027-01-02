import { SERVICES, SERVICE_CATEGORIES, ServiceCategory, StudioService } from './services';

export interface ServiceMetaEntry {
  id: string;
  isCustom: boolean;
  isHidden?: boolean;
  name: string;
  category: ServiceCategory;
  description: string;
  basePrice: number;
  discountPercent: number;
  discountLabel: string;
  sortOrder: number;
}

export function computeDiscountedPrice(basePrice: number, discountPercent: number): number {
  const safeBase = Math.max(0, Math.round(Number(basePrice) || 0));
  const safePct = Math.min(90, Math.max(0, Math.round(Number(discountPercent) || 0)));
  if (safePct <= 0) return safeBase;
  return Math.max(1, Math.round(safeBase * (1 - safePct / 100)));
}

export function mergeServicesWithMeta(entries: ServiceMetaEntry[]): StudioService[] {
  const overrideMap = new Map<string, ServiceMetaEntry>();
  const customEntries: ServiceMetaEntry[] = [];

  for (const entry of entries) {
    if (entry.isCustom) {
      customEntries.push(entry);
    } else if (entry.id) {
      overrideMap.set(entry.id, entry);
    }
  }

  const mergedBuiltIn: StudioService[] = [];
  for (const svc of SERVICES) {
    const ov = overrideMap.get(svc.id);
    if (!ov) {
      mergedBuiltIn.push(svc);
      continue;
    }
    if (ov.isHidden) continue;
    const basePrice = ov.basePrice > 0 ? ov.basePrice : svc.price;
    const hasPriceOverride = ov.basePrice > 0 && ov.basePrice !== svc.price;
    const pct = Math.min(90, Math.max(0, ov.discountPercent || 0));
    const finalPrice = computeDiscountedPrice(basePrice, pct);
    mergedBuiltIn.push({
      ...svc,
      price: finalPrice,
      defaultPrice: hasPriceOverride ? svc.price : undefined,
      hasPriceOverride: hasPriceOverride || undefined,
      originalPrice: pct > 0 ? basePrice : undefined,
      discountPercent: pct > 0 ? pct : undefined,
      discountLabel: ov.discountLabel || undefined,
    });
  }

  const mergedCustom: StudioService[] = customEntries.map((entry, idx) => {
    const safeCategory = SERVICE_CATEGORIES.includes(entry.category)
      ? entry.category
      : 'Makeup';
    const pct = Math.min(90, Math.max(0, entry.discountPercent || 0));
    const finalPrice = computeDiscountedPrice(entry.basePrice, pct);
    return {
      id: entry.id,
      number: SERVICES.length + idx + 1,
      category: safeCategory,
      name: entry.name || 'Custom Service',
      price: finalPrice,
      originalPrice: pct > 0 ? entry.basePrice : undefined,
      discountPercent: pct > 0 ? pct : undefined,
      discountLabel: entry.discountLabel || undefined,
      isCustom: true,
      description: entry.description || `Signature ${safeCategory.toLowerCase()} service.`,
    };
  });

  return [...mergedBuiltIn, ...mergedCustom];
}

export function getHiddenBuiltInServices(entries: ServiceMetaEntry[]): StudioService[] {
  const hiddenIds = new Set(
    entries.filter((e) => !e.isCustom && e.isHidden).map((e) => e.id)
  );
  return SERVICES.filter((svc) => hiddenIds.has(svc.id));
}

export function groupServicesByCategory(list: StudioService[]): {
  category: ServiceCategory;
  services: StudioService[];
}[] {
  return SERVICE_CATEGORIES.map((category) => ({
    category,
    services: list.filter((svc) => svc.category === category),
  }));
}

export async function fetchServiceMetaEntries(): Promise<ServiceMetaEntry[]> {
  try {
    const resp = await fetch('/api/services-manager', { method: 'GET' });
    if (!resp.ok) return [];
    const data = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      entries?: ServiceMetaEntry[];
    } | null;
    if (data?.ok && Array.isArray(data.entries)) {
      return data.entries;
    }
    return [];
  } catch {
    return [];
  }
}

export async function unlockServicesManager(password: string): Promise<string> {
  const resp = await fetch('/api/services-manager', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'unlock', password }),
  });
  if (resp.status === 404) {
    throw new Error(
      'Services Manager is not live on Vercel yet. Please push the latest code to GitHub and redeploy on Vercel.'
    );
  }
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    error?: string;
  };
  if (!resp.ok || !data.ok || !data.token) {
    throw new Error(data.error || 'Unable to unlock Services Manager. Please check GALLERY_PASSWORD in Vercel.');
  }
  return data.token;
}

export interface AddCustomServiceInput {
  token: string;
  name: string;
  category: ServiceCategory;
  price: number;
  description: string;
  discountPercent?: number;
  discountLabel?: string;
}

export async function addCustomServiceApi(
  input: AddCustomServiceInput
): Promise<ServiceMetaEntry> {
  const resp = await fetch('/api/services-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${input.token}`,
    },
    body: JSON.stringify({
      action: 'add_custom',
      name: input.name,
      category: input.category,
      price: input.price,
      description: input.description,
      discountPercent: input.discountPercent || 0,
      discountLabel: input.discountLabel || '',
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    entry?: ServiceMetaEntry;
    unauthorized?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.ok || !data.entry) {
    const err = new Error(data.error || 'Unable to add service.') as Error & {
      unauthorized?: boolean;
    };
    err.unauthorized = data.unauthorized || resp.status === 401;
    throw err;
  }
  return data.entry;
}

export interface UpdateServiceDiscountInput {
  token: string;
  id: string;
  isCustom?: boolean;
  discountPercent: number;
  discountLabel: string;
  basePrice?: number;
  resetBasePrice?: boolean;
}

export async function updateServiceDiscountApi(
  input: UpdateServiceDiscountInput
): Promise<ServiceMetaEntry> {
  const resp = await fetch('/api/services-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${input.token}`,
    },
    body: JSON.stringify({
      action: 'update_discount',
      id: input.id,
      isCustom: Boolean(input.isCustom),
      discountPercent: input.discountPercent,
      discountLabel: input.discountLabel,
      basePrice: input.basePrice,
      resetBasePrice: Boolean(input.resetBasePrice),
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    entry?: ServiceMetaEntry;
    unauthorized?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.ok || !data.entry) {
    const err = new Error(data.error || 'Unable to update service.') as Error & {
      unauthorized?: boolean;
    };
    err.unauthorized = data.unauthorized || resp.status === 401;
    throw err;
  }
  return data.entry;
}

export async function deleteAnyServiceApi(
  token: string,
  id: string,
  isCustom?: boolean
): Promise<'deleted' | 'hidden'> {
  const resp = await fetch('/api/services-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'delete_service', id, isCustom: Boolean(isCustom) }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    mode?: 'deleted' | 'hidden';
    unauthorized?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.ok) {
    const err = new Error(data.error || 'Unable to delete service.') as Error & {
      unauthorized?: boolean;
    };
    err.unauthorized = data.unauthorized || resp.status === 401;
    throw err;
  }
  return data.mode === 'deleted' ? 'deleted' : 'hidden';
}

export async function restoreServiceApi(token: string, id: string): Promise<void> {
  const resp = await fetch('/api/services-manager', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action: 'restore_service', id }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    unauthorized?: boolean;
    error?: string;
  };
  if (!resp.ok || !data.ok) {
    const err = new Error(data.error || 'Unable to restore service.') as Error & {
      unauthorized?: boolean;
    };
    err.unauthorized = data.unauthorized || resp.status === 401;
    throw err;
  }
}

export async function deleteCustomServiceApi(token: string, id: string): Promise<void> {
  await deleteAnyServiceApi(token, id, true);
}
