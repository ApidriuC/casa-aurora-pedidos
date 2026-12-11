import { useEffect, useRef } from 'react';
import { idCampo } from '../utils/validacion';

export interface ErrorVisible {
  campo: string;
  mensaje: string;
}

const etiqueta = (campo: string) => {
  const linea = /^lineas\.(\d+)\.(producto|cantidad)$/.exec(campo);
  if (linea) return `Línea ${Number(linea[1]) + 1}, ${linea[2]}`;
  return campo === 'asesora' ? 'Asesora' : campo === 'lineas' ? 'Líneas' : 'Pedido';
};

export function ResumenErrores({ errores, intento }: { errores: ErrorVisible[]; intento: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (intento > 0) ref.current?.focus();
  }, [intento]);

  if (errores.length === 0) return null;

  return (
    <div ref={ref} tabIndex={-1} className="resumen-errores" role="alert" aria-labelledby="titulo-errores">
      <h3 id="titulo-errores">Corrige {errores.length === 1 ? 'este dato' : `estos ${errores.length} datos`}:</h3>
      <ul>
        {errores.map((e) => (
          <li key={e.campo + e.mensaje}>
            <a href={`#${idCampo(e.campo)}`}>
              {etiqueta(e.campo)}: {e.mensaje}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
