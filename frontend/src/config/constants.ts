export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5080';
export const CAMPANA_VIGENTE = import.meta.env.VITE_CAMPANA ?? 'C-17';
export const MAX_LINEAS = 30;
export const MAX_CANTIDAD = 24;
export const TAMANO_PAGINA = 10;
export const REINTENTO_MS = 10_000;

export const SESIONES_SIMULADAS = [
  { token: 'dev-lider-lz0331', nombre: 'Líder de zona LZ-0331', rol: 'LIDER_ZONA', zona: 'LZ-0331' },
  { token: 'dev-gerente-lz0331', nombre: 'Gerente regional (LZ-0331)', rol: 'GERENTE_REGIONAL', zona: 'LZ-0331' },
] as const;

export const PRODUCTOS_CAMPANA = [
  { codigo: '10452', descripcion: 'Perfume Brisa 50 ml' },
  { codigo: '20318', descripcion: 'Crema corporal Avena 400 ml' },
  { codigo: '30777', descripcion: 'Set de ollas antiadherentes 5 piezas' },
  { codigo: '41120', descripcion: 'Labial mate Coral' },
  { codigo: '90001', descripcion: 'Catálogo C-18 (ayuda de venta)' },
  { codigo: '90015', descripcion: 'Bolsas de entrega x 20 (ayuda de venta)' },
] as const;
