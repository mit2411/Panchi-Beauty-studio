import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SERVICES, ServiceCategory, StudioService } from '../lib/services';
import {
  ServiceMetaEntry,
  fetchServiceMetaEntries,
  getHiddenBuiltInServices,
  groupServicesByCategory,
  mergeServicesWithMeta,
} from '../lib/servicesManager';

interface ServicesContextValue {
  services: StudioService[];
  hiddenServices: StudioService[];
  metaEntries: ServiceMetaEntry[];
  groupedServices: { category: ServiceCategory; services: StudioService[] }[];
  refreshServices: () => Promise<void>;
  getServiceById: (id: string) => StudioService | undefined;
}

const defaultGrouped = groupServicesByCategory(SERVICES);

const ServicesContext = createContext<ServicesContextValue>({
  services: SERVICES,
  hiddenServices: [],
  metaEntries: [],
  groupedServices: defaultGrouped,
  refreshServices: async () => {},
  getServiceById: (id) => SERVICES.find((s) => s.id === id),
});

export function ServicesProvider({ children }: { children: ReactNode }) {
  const [metaEntries, setMetaEntries] = useState<ServiceMetaEntry[]>([]);

  const refreshServices = useCallback(async () => {
    const entries = await fetchServiceMetaEntries();
    setMetaEntries(entries);
  }, []);

  useEffect(() => {
    void refreshServices();
  }, [refreshServices]);

  const services = useMemo(() => mergeServicesWithMeta(metaEntries), [metaEntries]);
  const hiddenServices = useMemo(() => getHiddenBuiltInServices(metaEntries), [metaEntries]);
  const groupedServices = useMemo(() => groupServicesByCategory(services), [services]);

  const getServiceById = useCallback(
    (id: string) => services.find((svc) => svc.id === id),
    [services]
  );

  const value = useMemo(
    () => ({
      services,
      hiddenServices,
      metaEntries,
      groupedServices,
      refreshServices,
      getServiceById,
    }),
    [services, hiddenServices, metaEntries, groupedServices, refreshServices, getServiceById]
  );

  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices() {
  return useContext(ServicesContext);
}
