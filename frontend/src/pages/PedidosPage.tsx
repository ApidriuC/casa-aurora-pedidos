import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CAMPANA_VIGENTE } from '../config/constants';
import type { Sesion } from '../interfaces/pedido';
import { FormularioPedido } from '../components/FormularioPedido';
import { ListaPedidos } from '../components/ListaPedidos';

export function PedidosPage({ sesion }: { sesion: Sesion }) {
  const queryClient = useQueryClient();
  const alRegistrar = useCallback(() => void queryClient.invalidateQueries({ queryKey: ['pedidos'] }), [queryClient]);

  return (
    <>
      {sesion.rol === 'LIDER_ZONA' && <FormularioPedido token={sesion.token} alRegistrar={alRegistrar} />}
      <ListaPedidos token={sesion.token} campana={CAMPANA_VIGENTE} />
    </>
  );
}
