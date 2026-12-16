/** Departamento → provincias → distritos (ubigeo INEI), para los selectores de entrega. */
export interface DepartmentOption {
  code: string;
  name: string;
  provinces: ProvinceOption[];
}

export interface ProvinceOption {
  code: string;
  name: string;
  districts: DistrictOption[];
}

export interface DistrictOption {
  /** Ubigeo de 6 dígitos. */
  code: string;
  name: string;
}

/** Agencia Shalom donde el cliente recoge su pedido. */
export interface ShalomAgency {
  id: string;
  name: string;
  address: string;
  ubigeo: string;
  latitude: number;
  longitude: number;
  schedule: string | null;
  /** true = agencia de ejemplo (aún no hay lista real cargada). */
  example: boolean;
}

/** Respuesta de /shipping/shalom-agencies para un distrito. */
export interface AgencyLookup {
  /** Dónde se encontraron: en el distrito, su provincia, su departamento o ninguna. */
  matchedBy: 'district' | 'province' | 'department' | 'none';
  agencies: ShalomAgency[];
  /** Si el motorizado llega a ese distrito. */
  motorizadoCovers: boolean;
}

/** Departamento y provincia de un ubigeo, para abrir los selectores ya elegidos. */
export function selectionOf(ubigeo: string | null | undefined): {
  department: string;
  province: string;
  district: string;
} {
  if (!ubigeo || !/^\d{6}$/.test(ubigeo)) return { department: '', province: '', district: '' };
  return { department: ubigeo.slice(0, 2), province: ubigeo.slice(0, 4), district: ubigeo };
}
