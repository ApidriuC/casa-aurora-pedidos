import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { REINTENTO_MS } from '../config/constants';
import type { ErrorCampo, Pedido, SolicitudPedido } from '../interfaces/pedido';
import { pedidosService } from '../services/pedidosService';

export interface Rechazo {
  status: number;
  mensaje?: string;
  errores?: ErrorCampo[];
}

export interface PedidoEnCola {
  clave: string;
  solicitud: SolicitudPedido;
  estado: 'pendiente' | 'enviando' | 'rechazado';
  rechazo?: Rechazo;
}

export type ResultadoEnvio =
  | { tipo: 'registrado'; pedido: Pedido }
  | { tipo: 'rechazado'; rechazo: Rechazo }
  | { tipo: 'en-cola' };

type Respuesta = { tipo: 'registrado'; pedido: Pedido } | { tipo: 'rechazado'; rechazo: Rechazo } | { tipo: 'sin-conexion' };

const esFallaTemporal = (error: unknown) =>
  axios.isAxiosError(error) && (!error.response || error.response.status >= 500 || error.response.status === 429);

const aRechazo = (error: unknown): Rechazo => {
  const r = axios.isAxiosError(error) ? error.response : undefined;
  return { status: r?.status ?? 0, mensaje: r?.data?.mensaje, errores: r?.data?.errores };
};

// La cola vive solo en memoria: nada de asesoras ni pedidos se guarda en el celular.
export function useColaPedidos(token: string, alRegistrar: (pedido: Pedido) => void) {
  const cola = useRef<PedidoEnCola[]>([]);
  const [, setVersion] = useState(0);
  const [sinConexion, setSinConexion] = useState(() => !navigator.onLine);
  const [registradosDesdeCola, setRegistradosDesdeCola] = useState<Pedido[]>([]);
  const procesando = useRef(false);

  const actualizar = (cambio: (lista: PedidoEnCola[]) => PedidoEnCola[]) => {
    cola.current = cambio(cola.current);
    setVersion((v) => v + 1);
  };
  const cambiarEstado = (clave: string, datos: Partial<PedidoEnCola>) =>
    actualizar((lista) => lista.map((p) => (p.clave === clave ? { ...p, ...datos } : p)));
  const quitar = (clave: string) => actualizar((lista) => lista.filter((p) => p.clave !== clave));

  const enviar = useCallback(
    async (item: PedidoEnCola): Promise<Respuesta> => {
      cambiarEstado(item.clave, { estado: 'enviando' });
      try {
        const pedido = await pedidosService.registrar(token, item.clave, item.solicitud);
        quitar(item.clave);
        setSinConexion(false);
        return { tipo: 'registrado', pedido };
      } catch (error) {
        if (esFallaTemporal(error)) {
          cambiarEstado(item.clave, { estado: 'pendiente' });
          setSinConexion(true);
          return { tipo: 'sin-conexion' };
        }
        return { tipo: 'rechazado', rechazo: aRechazo(error) };
      }
    },
    [token],
  );

  const procesarCola = useCallback(async () => {
    if (procesando.current) return;
    procesando.current = true;
    try {
      let siguiente = cola.current.find((p) => p.estado === 'pendiente');
      while (siguiente) {
        const r = await enviar(siguiente);
        if (r.tipo === 'sin-conexion') break;
        if (r.tipo === 'registrado') {
          setRegistradosDesdeCola((lista) => [r.pedido, ...lista]);
          alRegistrar(r.pedido);
        } else {
          cambiarEstado(siguiente.clave, { estado: 'rechazado', rechazo: r.rechazo });
        }
        siguiente = cola.current.find((p) => p.estado === 'pendiente');
      }
    } finally {
      procesando.current = false;
    }
  }, [enviar, alRegistrar]);

  // Con la cola vacía y señal se envía de inmediato; si no, el pedido espera su turno en la cola.
  const agregar = useCallback(
    async (solicitud: SolicitudPedido): Promise<ResultadoEnvio> => {
      const item: PedidoEnCola = { clave: crypto.randomUUID(), solicitud, estado: 'pendiente' };
      const hayPendientes = cola.current.some((p) => p.estado !== 'rechazado');
      actualizar((lista) => [...lista, item]);
      if (sinConexion || hayPendientes) {
        if (!sinConexion) void procesarCola();
        return { tipo: 'en-cola' };
      }

      procesando.current = true;
      try {
        const r = await enviar(item);
        if (r.tipo === 'rechazado') quitar(item.clave);
        return r.tipo === 'sin-conexion' ? { tipo: 'en-cola' } : r;
      } finally {
        procesando.current = false;
      }
    },
    [sinConexion, enviar, procesarCola],
  );

  const eliminar = useCallback((clave: string) => {
    if (cola.current.find((p) => p.clave === clave)?.estado !== 'enviando') quitar(clave);
  }, []);

  useEffect(() => {
    const conSenal = () => {
      setSinConexion(false);
      void procesarCola();
    };
    const sinSenal = () => setSinConexion(true);
    window.addEventListener('online', conSenal);
    window.addEventListener('offline', sinSenal);
    return () => {
      window.removeEventListener('online', conSenal);
      window.removeEventListener('offline', sinSenal);
    };
  }, [procesarCola]);

  const pendientes = cola.current.filter((p) => p.estado !== 'rechazado').length;

  useEffect(() => {
    if (!sinConexion || pendientes === 0) return;
    const temporizador = window.setInterval(() => void procesarCola(), REINTENTO_MS);
    return () => window.clearInterval(temporizador);
  }, [sinConexion, pendientes, procesarCola]);

  const hayEnCola = cola.current.length > 0;
  useEffect(() => {
    if (!hayEnCola) return;
    const advertir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', advertir);
    return () => window.removeEventListener('beforeunload', advertir);
  }, [hayEnCola]);

  return {
    cola: cola.current,
    pendientes,
    sinConexion,
    registradosDesdeCola,
    agregar,
    eliminar,
    reintentar: procesarCola,
  };
}
