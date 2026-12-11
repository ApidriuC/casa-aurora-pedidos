import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SESIONES_SIMULADAS } from './config/constants';
import type { Sesion } from './interfaces/pedido';
import { PedidosPage } from './pages/PedidosPage';

export function crearQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { gcTime: 60_000, retry: 1, refetchOnWindowFocus: false } } });
}

export default function App({ queryClient = crearQueryClient() }: { queryClient?: QueryClient }) {
  const [sesion, setSesion] = useState<Sesion>(SESIONES_SIMULADAS[0]);

  return (
    <QueryClientProvider client={queryClient}>
      <header className="encabezado">
        <h1>Pedidos de la zona {sesion.zona}</h1>
        <label htmlFor="sesion">Sesión simulada</label>
        <select
          id="sesion"
          value={sesion.token}
          onChange={(e) => setSesion(SESIONES_SIMULADAS.find((s) => s.token === e.target.value)!)}
        >
          {SESIONES_SIMULADAS.map((s) => (
            <option key={s.token} value={s.token}>
              {s.nombre}
            </option>
          ))}
        </select>
      </header>
      <main>
        <PedidosPage key={sesion.token} sesion={sesion} />
      </main>
    </QueryClientProvider>
  );
}
