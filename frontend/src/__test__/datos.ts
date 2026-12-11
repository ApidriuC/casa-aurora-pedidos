import type { ListaPedidos, Pedido } from '../interfaces/pedido';

export const pedidoS1: Pedido = {
  id: 'P-1',
  campana: 'C-17',
  zona: 'LZ-0331',
  asesora: 'AS-50211',
  lineas: [{ producto: '10452', cantidad: 2, precio_catalogo: 89900, comisionable: true }],
  valor_comisionable: 428800,
  valor_no_comisionable: 6000,
  porcentaje_ganancia: 30,
  ganancia: 128640,
  valor_a_pagar: 306160,
  fecha_hora: '2026-11-19T08:05:00-05:00',
};

export const listaVacia: ListaPedidos = {
  items: [],
  pagina: 1,
  tamano: 10,
  total: 0,
  valor_catalogo: 0,
  ganancia: 0,
  valor_a_pagar: 0,
  calculado_en: '2026-11-19T08:05:00-05:00',
};

export const listaConUno: ListaPedidos = { ...listaVacia, items: [pedidoS1], total: 1, valor_catalogo: 434800, ganancia: 128640, valor_a_pagar: 306160 };

export const errorAxios = (status?: number, data?: unknown) =>
  Object.assign(new Error('fallo'), { isAxiosError: true, response: status ? { status, data } : undefined });
