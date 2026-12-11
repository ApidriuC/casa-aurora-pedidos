import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { REINTENTO_MS } from '../config/constants';
import type { ErrorCampo, Pedido, SolicitudPedido } from '../interfaces/pedido';
import { pedidosService } from '../services/pedidosService';

export type EstadoEnvio =
  | { tipo: 'inactivo' }
  | { tipo: 'enviando' }
  | { tipo: 'sin-conexion' }
  | { tipo: 'registrado'; pedido: Pedido }
  | { tipo: 'rechazado'; status: number; mensaje?: string; errores?: ErrorCampo[] };

const esFallaTemporal = (error: unknown) =>
  axios.isAxiosError(error) && (!error.response || error.response.status >= 500 || error.response.status === 429);

export function useEnvioPedido(token: string, alRegistrar: (pedido: Pedido) => void) {
  const [estado, setEstado] = useState<EstadoEnvio>({ tipo: 'inactivo' });
  const pendiente = useRef<{ clave: string; solicitud: SolicitudPedido } | null>(null);
  const enCurso = useRef(false);

  const intentar = useCallback(async () => {
    if (!pendiente.current || enCurso.current) return;
    enCurso.current = true;
    setEstado({ tipo: 'enviando' });
    try {
      const pedido = await pedidosService.registrar(token, pendiente.current.clave, pendiente.current.solicitud);
      pendiente.current = null;
      setEstado({ tipo: 'registrado', pedido });
      alRegistrar(pedido);
    } catch (error) {
      if (esFallaTemporal(error)) {
        setEstado({ tipo: 'sin-conexion' });
      } else {
        pendiente.current = null;
        const respuesta = axios.isAxiosError(error) ? error.response : undefined;
        setEstado({
          tipo: 'rechazado',
          status: respuesta?.status ?? 0,
          mensaje: respuesta?.data?.mensaje,
          errores: respuesta?.data?.errores,
        });
      }
    } finally {
      enCurso.current = false;
    }
  }, [token, alRegistrar]);

  // La misma clave se conserva hasta tener respuesta definitiva: un reenvío nunca crea un segundo pedido.
  const enviar = useCallback(
    (solicitud: SolicitudPedido) => {
      pendiente.current ??= { clave: crypto.randomUUID(), solicitud };
      return intentar();
    },
    [intentar],
  );

  useEffect(() => {
    if (estado.tipo !== 'sin-conexion') return;
    const reintentar = () => void intentar();
    window.addEventListener('online', reintentar);
    const temporizador = window.setInterval(reintentar, REINTENTO_MS);
    return () => {
      window.removeEventListener('online', reintentar);
      window.clearInterval(temporizador);
    };
  }, [estado.tipo, intentar]);

  return {
    estado,
    enviar,
    reintentar: intentar,
    bloqueado: estado.tipo === 'enviando' || estado.tipo === 'sin-conexion',
  };
}
