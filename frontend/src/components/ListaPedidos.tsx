import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { TAMANO_PAGINA } from '../config/constants';
import { pedidosService } from '../services/pedidosService';
import { formatoFecha, formatoPesos } from '../utils/formato';

interface Props {
  token: string;
  campana: string;
}

export function ListaPedidos({ token, campana }: Props) {
  const [pagina, setPagina] = useState(1);
  const { data, isPending, isError, isFetching, fetchStatus, refetch } = useQuery({
    queryKey: ['pedidos', token, campana, pagina],
    queryFn: () => pedidosService.listar(token, campana, pagina, TAMANO_PAGINA),
    placeholderData: keepPreviousData,
  });

  // Sin red, React Query deja la consulta en pausa en vez de fallar.
  const sinConexion = fetchStatus === 'paused';
  const paginas = data ? Math.max(1, Math.ceil(data.total / TAMANO_PAGINA)) : 1;

  return (
    <section aria-labelledby="titulo-lista" className="tarjeta">
      <h2 id="titulo-lista">Pedidos de la zona en {campana}</h2>
      {isPending && !sinConexion && <p role="status">Cargando pedidos…</p>}
      {(sinConexion || (isError && !isFetching)) && (
        <div role="alert" className="aviso aviso-lista">
          <p>
            <strong>{sinConexion ? 'Sin conexión.' : 'No se pudieron cargar los pedidos.'}</strong>{' '}
            {sinConexion && 'Revisa la señal; los pedidos se cargarán al volver la conexión.'}
            {data && ' Los datos que ves pueden no estar actualizados.'}
          </p>
          <button type="button" onClick={() => void refetch()}>
            Recargar
          </button>
        </div>
      )}
      {data && (
        <>
          <dl className="totales">
            <div>
              <dt>Pedidos</dt>
              <dd>{data.total}</dd>
            </div>
            <div>
              <dt>Valor catálogo</dt>
              <dd>{formatoPesos(data.valor_catalogo)}</dd>
            </div>
            <div>
              <dt>Ganancia</dt>
              <dd>{formatoPesos(data.ganancia)}</dd>
            </div>
            <div>
              <dt>Valor a pagar</dt>
              <dd>{formatoPesos(data.valor_a_pagar)}</dd>
            </div>
          </dl>
          {data.items.length === 0 ? (
            <p>Aún no hay pedidos en esta campaña.</p>
          ) : (
            <div className="tabla-desplazable" role="region" aria-labelledby="titulo-lista" tabIndex={0}>
              <table>
                <caption className="visualmente-oculto">
                  Pedidos de la zona, página {pagina} de {paginas}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Asesora</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Ganancia</th>
                    <th scope="col">Valor a pagar</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{p.asesora}</th>
                      <td>{formatoFecha(p.fecha_hora)}</td>
                      <td>{formatoPesos(p.ganancia)}</td>
                      <td>{formatoPesos(p.valor_a_pagar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <nav aria-label="Paginación de pedidos" className="paginacion">
            <button type="button" className="secundario" onClick={() => setPagina((p) => p - 1)} disabled={pagina <= 1}>
              Anterior
            </button>
            <span aria-live="polite">
              Página {pagina} de {paginas}
            </span>
            <button type="button" className="secundario" onClick={() => setPagina((p) => p + 1)} disabled={pagina >= paginas}>
              Siguiente
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
