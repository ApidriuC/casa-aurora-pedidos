export type Rol = 'LIDER_ZONA' | 'GERENTE_REGIONAL';

export interface Sesion {
  token: string;
  nombre: string;
  rol: Rol;
  zona: string;
}

export interface LineaFormulario {
  producto: string;
  cantidad: number;
}

export interface SolicitudPedido {
  asesora: string;
  lineas: LineaFormulario[];
}

export interface Linea {
  producto: string;
  cantidad: number;
  precio_catalogo: number;
  comisionable: boolean;
}

export interface Pedido {
  id: string;
  campana: string;
  zona: string;
  asesora: string;
  lineas: Linea[];
  valor_comisionable: number;
  valor_no_comisionable: number;
  porcentaje_ganancia: number;
  ganancia: number;
  valor_a_pagar: number;
  fecha_hora: string;
}

export interface ListaPedidos {
  items: Pedido[];
  pagina: number;
  tamano: number;
  total: number;
  valor_catalogo: number;
  ganancia: number;
  valor_a_pagar: number;
  calculado_en: string;
}

export interface ErrorCampo {
  campo: string;
  mensaje: string;
}
