import type { Rechazo } from '../hooks/useColaPedidos';

export const motivoRechazo = (r?: Rechazo) => {
  if (!r) return '';
  if (r.status === 404) return 'La asesora no existe o no pertenece a tu zona.';
  if (r.errores?.length) return r.errores.map((e) => e.mensaje).join(' ');
  return r.mensaje ?? 'No se pudo registrar el pedido.';
};
