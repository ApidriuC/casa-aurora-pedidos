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
