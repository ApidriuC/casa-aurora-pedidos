import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CAMPANA_VIGENTE } from '../config/constants';
import type { Sesion } from '../interfaces/pedido';
import { FormularioPedido } from '../components/FormularioPedido';
import { ListaPedidos } from '../components/ListaPedidos';

interface Props {
  sesion: Sesion;
  alCambiarCola: (sinEnviar: number) => void;
}

export function PedidosPage({ sesion, alCambiarCola }: Props) {
  const queryClient = useQueryClient();
  const alRegistrar = useCallback(() => void queryClient.invalidateQueries({ queryKey: ['pedidos'] }), [queryClient]);

  return (
    <>
      {sesion.rol === 'LIDER_ZONA' && (
        <FormularioPedido token={sesion.token} alRegistrar={alRegistrar} alCambiarCola={alCambiarCola} />
      )}
      <ListaPedidos token={sesion.token} campana={CAMPANA_VIGENTE} />
    </>
  );
}
