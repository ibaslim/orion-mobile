/** Geo Fencing's facility types, in the web app's order and colours (`ORION_POWER_FILTERS`). */
export const FACILITY_TYPES = [
  { key: 'hydro', label: 'Hydro', color: '#2563eb' },
  { key: 'solar', label: 'Solar', color: '#facc15' },
  { key: 'wind', label: 'Wind', color: '#16a34a' },
  { key: 'gas', label: 'Gas', color: '#f59e0b' },
  { key: 'coal', label: 'Coal', color: '#111827' },
  { key: 'oil', label: 'Oil', color: '#f97316' },
  { key: 'nuclear', label: 'Nuclear', color: '#dc2626' },
  { key: 'geothermal', label: 'Geothermal', color: '#ec4899' },
  { key: 'biomass', label: 'Biomass', color: '#84cc16' },
  { key: 'waste', label: 'Waste', color: '#8b5cf6' },
  { key: 'storage', label: 'Storage', color: '#06b6d4' },
  { key: 'cogeneration', label: 'Cogeneration', color: '#14b8a6' },
  { key: 'petcoke', label: 'Petcoke', color: '#78716c' },
  { key: 'wave_and_tidal', label: 'Wave & tidal', color: '#0ea5e9' },
  { key: 'airport', label: 'Airport', color: '#9333ea' },
  { key: 'port', label: 'Port', color: '#0d9488' },
  { key: 'warehouse', label: 'Warehouse', color: '#92400e' },
  { key: 'industrial', label: 'Industrial', color: '#6b7280' },
  { key: 'military', label: 'Military', color: '#d71c1c' },
  { key: 'other', label: 'Other', color: '#a3a3a3' },
] as const;

export type FacilityType = (typeof FACILITY_TYPES)[number]['key'];

/** Other names records use for a type, as the web's `FACILITY_TYPE_MAP`. */
export const FACILITY_TYPE_NAMES: Readonly<Record<FacilityType, readonly string[]>> = {
  hydro: ['hydroelectric', 'hydropower'],
  solar: ['photovoltaic', 'pv'],
  wind: ['wind_turbine', 'windfarm'],
  gas: ['natural_gas', 'lng', 'cng'],
  coal: ['lignite'],
  oil: ['diesel', 'petroleum', 'fuel_oil'],
  nuclear: ['atomic'],
  geothermal: ['geotherm'],
  biomass: ['biogas', 'wood', 'bagasse'],
  waste: ['waste_to_energy', 'landfill_gas'],
  storage: ['battery', 'pumped_hydro'],
  cogeneration: ['chp', 'combined_heat_power'],
  petcoke: [],
  wave_and_tidal: ['wave', 'tidal', 'tidal_stream'],
  airport: ['aerodrome', 'airfield', 'heliport'],
  port: [
    'ports', 'harbour', 'harbours', 'harbor', 'harbors', 'seaport', 'sea_port', 'dock', 'docks', 'marina', 'pier',
    'quay', 'jetty', 'wharf', 'shipyard', 'boatyard', 'crane', 'crane_rail', 'ferry', 'ferry_terminal',
    'harbour_master', 'port_terminal', 'container_terminal', 'cargo_terminal', 'breakwater', 'dolphin', 'mooring',
    'anchorage', 'berth',
  ],
  warehouse: ['depot', 'storage_depot'],
  industrial: ['industry', 'factory'],
  military: ['barracks', 'military_base'],
  other: [],
};
