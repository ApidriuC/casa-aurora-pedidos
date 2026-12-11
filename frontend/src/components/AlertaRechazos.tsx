import type { PedidoEnCola } from '../hooks/useColaPedidos';
import { motivoRechazo } from '../utils/rechazo';

export function AlertaRechazos({ cola }: { cola: PedidoEnCola[] }) {
  const rechazados = cola.filter((p) => p.estado === 'rechazado');
  if (rechazados.length === 0) return null;

  return (
    <div role="alert" aria-label="Pedidos no registrados" className="alerta-rechazos">
      <p>
        <strong>
          {rechazados.length === 1
            ? 'Un pedido de la cola no se registró:'
            : `${rechazados.length} pedidos de la cola no se registraron:`}
        </strong>
      </p>
      <ul>
        {rechazados.map((p) => (
          <li key={p.clave}>
            <strong>{p.solicitud.asesora}</strong>: {motivoRechazo(p.rechazo)}
          </li>
        ))}
      </ul>
      <p>
        <a href="#titulo-cola">Corrígelos o elimínalos en «Pedidos sin enviar»</a>.
      </p>
    </div>
  );
}
