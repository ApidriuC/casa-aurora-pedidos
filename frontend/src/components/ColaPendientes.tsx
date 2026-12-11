import type { Pedido } from '../interfaces/pedido';
import type { PedidoEnCola } from '../hooks/useColaPedidos';
import { PRODUCTOS_CAMPANA } from '../config/constants';
import { formatoPesos } from '../utils/formato';

interface Props {
  cola: PedidoEnCola[];
  sinConexion: boolean;
  registrados: Pedido[];
  alEliminar: (item: PedidoEnCola) => void;
  alCorregir: (item: PedidoEnCola) => void;
  alReintentar: () => void;
}

const nombre = (codigo: string) => PRODUCTOS_CAMPANA.find((p) => p.codigo === codigo)?.descripcion;

const motivo = (item: PedidoEnCola) => {
  const r = item.rechazo;
  if (!r) return '';
  if (r.status === 404) return 'La asesora no existe o no pertenece a tu zona.';
  if (r.errores?.length) return r.errores.map((e) => e.mensaje).join(' ');
  return r.mensaje ?? 'No se pudo registrar el pedido.';
};

const ESTADOS = {
  pendiente: 'Pendiente — NO registrado',
  enviando: 'Enviando…',
  rechazado: 'Rechazado',
} as const;

export function ColaPendientes({ cola, sinConexion, registrados, alEliminar, alCorregir, alReintentar }: Props) {
  const pendientes = cola.filter((p) => p.estado !== 'rechazado').length;
  if (!sinConexion && cola.length === 0 && registrados.length === 0) return null;

  return (
    <section aria-labelledby="titulo-cola" className="tarjeta cola">
      <h2 id="titulo-cola">Pedidos sin enviar ({cola.length})</h2>

      <div role="status" aria-live="polite">
        {sinConexion && (
          <div className="aviso">
            <p>
              <strong>Sin conexión.</strong> Puedes seguir registrando: los pedidos quedan aquí y se envían solos, en orden, al volver
              la señal. <strong>No cierres ni recargues la página</strong>: la cola no se guarda en el celular.
            </p>
            {pendientes > 0 && (
              <button type="button" onClick={alReintentar}>
                Reintentar ahora
              </button>
            )}
          </div>
        )}
      </div>

      {cola.length > 0 && (
        <ul className="lista-cola">
          {cola.map((item) => (
            <li key={item.clave} className={`item-cola item-${item.estado}`}>
              <div className="item-cola-encabezado">
                <strong>{item.solicitud.asesora}</strong>
                <span className="etiqueta-estado">{ESTADOS[item.estado]}</span>
              </div>
              <ul className="item-cola-lineas">
                {item.solicitud.lineas.map((l, i) => (
                  <li key={i}>
                    {l.producto} × {l.cantidad}
                    {nombre(l.producto) && <span className="nombre-producto"> · {nombre(l.producto)}</span>}
                  </li>
                ))}
              </ul>
              {item.estado === 'rechazado' && <p className="error">{motivo(item)}</p>}
              <div className="item-cola-acciones">
                {item.estado === 'rechazado' && (
                  <button type="button" className="secundario" onClick={() => alCorregir(item)}>
                    Corregir
                  </button>
                )}
                <button
                  type="button"
                  className="secundario"
                  disabled={item.estado === 'enviando'}
                  onClick={() => alEliminar(item)}
                  aria-label={`Eliminar de la cola el pedido de ${item.solicitud.asesora}`}
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {registrados.length > 0 && (
        <>
          <h3>Registrados al volver la señal</h3>
          <ul className="lista-cola">
            {registrados.map((p) => (
              <li key={p.id} className="item-cola item-registrado">
                <div className="item-cola-encabezado">
                  <strong>{p.asesora}</strong>
                  <span className="etiqueta-estado">Registrado en {p.campana}</span>
                </div>
                <p>
                  Ganancia ({p.porcentaje_ganancia} %): <strong>{formatoPesos(p.ganancia)}</strong> · Valor a pagar:{' '}
                  <strong>{formatoPesos(p.valor_a_pagar)}</strong>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
