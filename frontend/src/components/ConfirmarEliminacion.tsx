import { useEffect, useRef } from 'react';
import type { PedidoEnCola } from '../hooks/useColaPedidos';

interface Props {
  item: PedidoEnCola | null;
  alConfirmar: (item: PedidoEnCola) => void;
  alCerrar: () => void;
}

export function ConfirmarEliminacion({ item, alConfirmar, alCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const origen = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (item && dialogo && !dialogo.open) {
      origen.current = document.activeElement as HTMLElement | null;
      dialogo.showModal();
    }
  }, [item]);

  const cerrar = () => {
    alCerrar();
    // Si el pedido sigue en la cola, el foco vuelve a su botón Eliminar.
    if (origen.current?.isConnected) origen.current.focus();
  };

  return (
    <dialog
      ref={ref}
      className="modal modal-peligro"
      aria-labelledby="titulo-eliminar"
      aria-describedby="detalle-eliminar"
      onClose={cerrar}
    >
      {item && (
        <>
          <h2 id="titulo-eliminar">Eliminar pedido de la cola</h2>
          <p id="detalle-eliminar">
            El pedido de <strong>{item.solicitud.asesora}</strong> se quitará de la cola y <strong>no se registrará</strong>.
          </p>
          <ul className="item-cola-lineas">
            {item.solicitud.lineas.map((l, i) => (
              <li key={i}>
                {l.producto} × {l.cantidad}
              </li>
            ))}
          </ul>
          <div className="modal-acciones">
            <button type="button" className="secundario" onClick={() => ref.current?.close()}>
              Cancelar
            </button>
            <button
              type="button"
              className="boton-peligro"
              onClick={() => {
                alConfirmar(item);
                ref.current?.close();
              }}
            >
              Eliminar
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
