import { useEffect, useRef } from 'react';
import type { Pedido } from '../interfaces/pedido';
import { formatoPesos } from '../utils/formato';

interface Props {
  pedido: Pedido | null;
  alCerrar: () => void;
}

export function ConfirmacionPedido({ pedido, alCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (pedido && dialogo && !dialogo.open) dialogo.showModal();
  }, [pedido]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="titulo-confirmacion"
      aria-describedby="detalle-confirmacion"
      onClose={alCerrar}
    >
      {pedido && (
        <>
          <h2 id="titulo-confirmacion">Pedido registrado</h2>
          <p id="detalle-confirmacion">
            El pedido de <strong>{pedido.asesora}</strong> quedó registrado en la campaña <strong>{pedido.campana}</strong>.
          </p>
          <dl className="modal-detalle">
            <dt>Ganancia ({pedido.porcentaje_ganancia} %)</dt>
            <dd>{formatoPesos(pedido.ganancia)}</dd>
            <dt>Valor a pagar</dt>
            <dd>{formatoPesos(pedido.valor_a_pagar)}</dd>
            <dt>Número de pedido</dt>
            <dd>{pedido.id}</dd>
          </dl>
          <div className="modal-acciones">
            <button type="button" autoFocus onClick={() => ref.current?.close()}>
              Aceptar
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
