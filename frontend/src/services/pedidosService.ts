import axios from 'axios';
import { API_URL } from '../config/constants';
import type { ListaPedidos, Pedido, SolicitudPedido } from '../interfaces/pedido';

const http = axios.create({ baseURL: `${API_URL}/api/v1`, timeout: 15_000 });

const autorizacion = (token: string) => ({ Authorization: `Bearer ${token}` });

export const pedidosService = {
  async registrar(token: string, clave: string, solicitud: SolicitudPedido): Promise<Pedido> {
    const { data } = await http.post<Pedido>('/pedidos', solicitud, {
      headers: { ...autorizacion(token), 'Idempotency-Key': clave },
    });
    return data;
  },

  async listar(token: string, campana: string, pagina: number, tamano: number): Promise<ListaPedidos> {
    const { data } = await http.get<ListaPedidos>('/pedidos', {
      headers: autorizacion(token),
      params: { campana, pagina, tamano },
    });
    return data;
  },
};
