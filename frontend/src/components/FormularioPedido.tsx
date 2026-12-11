import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { useFieldArray, useForm, useWatch, type FieldErrors, type Path } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { MAX_LINEAS, PRODUCTOS_CAMPANA } from '../config/constants';
import type { Pedido, SolicitudPedido } from '../interfaces/pedido';
import { useColaPedidos, type PedidoEnCola, type Rechazo } from '../hooks/useColaPedidos';
import {
  MAX_DIGITOS_CANTIDAD,
  campoServidorAFormulario,
  esquemaPedido,
  formatoAsesora,
  idCampo,
  soloDigitos,
} from '../utils/validacion';
import { ResumenErrores, type ErrorVisible } from './ResumenErrores';
import { ConfirmacionPedido } from './ConfirmacionPedido';
import { ColaPendientes } from './ColaPendientes';
import { ConfirmarEliminacion } from './ConfirmarEliminacion';
import { AlertaRechazos } from './AlertaRechazos';

const IconoBasura = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
  </svg>
);

const nombreProducto = (codigo?: string) => PRODUCTOS_CAMPANA.find((p) => p.codigo === codigo?.trim())?.descripcion;

const lineaVacia = { producto: '', cantidad: 1 };

const aplanarErrores = (errores: FieldErrors<SolicitudPedido>): ErrorVisible[] => {
  const lista: ErrorVisible[] = [];
  if (errores.asesora?.message) lista.push({ campo: 'asesora', mensaje: errores.asesora.message });
  if (errores.lineas?.message) lista.push({ campo: 'lineas', mensaje: errores.lineas.message });
  if (errores.lineas?.root?.message) lista.push({ campo: 'lineas', mensaje: errores.lineas.root.message });
  if (Array.isArray(errores.lineas)) {
    errores.lineas.forEach((linea, i) => {
      if (linea?.producto?.message) lista.push({ campo: `lineas.${i}.producto`, mensaje: linea.producto.message });
      if (linea?.cantidad?.message) lista.push({ campo: `lineas.${i}.cantidad`, mensaje: linea.cantidad.message });
    });
  }
  if (errores.root?.servidor?.message) lista.push({ campo: 'pedido', mensaje: errores.root.servidor.message });
  return lista;
};

interface Props {
  token: string;
  alRegistrar: (pedido: Pedido) => void;
  alCambiarCola?: (sinEnviar: number) => void;
}

export function FormularioPedido({ token, alRegistrar, alCambiarCola }: Props) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<SolicitudPedido>({
    resolver: yupResolver(esquemaPedido),
    defaultValues: { asesora: '', lineas: [lineaVacia] },
    shouldFocusError: false,
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'lineas' });
  const lineasActuales = useWatch({ control, name: 'lineas' });

  const campoAsesora = register('asesora');
  const alEscribirAsesora = (e: ChangeEvent<HTMLInputElement>) => {
    e.target.value = formatoAsesora(e.target.value);
    return campoAsesora.onChange(e);
  };

  const registrarCantidad = (i: number) => {
    const campo = register(`lineas.${i}.cantidad`, { setValueAs: (v) => (v === '' ? Number.NaN : Number(v)) });
    return {
      ...campo,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        e.target.value = soloDigitos(e.target.value);
        return campo.onChange(e);
      },
    };
  };
  const [intentoFallido, setIntentoFallido] = useState(0);
  const [confirmado, setConfirmado] = useState<Pedido | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [avisoCola, setAvisoCola] = useState('');
  const cola = useColaPedidos(token, alRegistrar);

  useEffect(() => {
    if (cola.pendientes === 0) setAvisoCola('');
  }, [cola.pendientes]);

  const sinEnviar = cola.cola.length;
  useEffect(() => {
    alCambiarCola?.(sinEnviar);
  }, [sinEnviar, alCambiarCola]);
  useEffect(() => () => alCambiarCola?.(0), [alCambiarCola]);

  const aplicarRechazo = useCallback(
    (rechazo?: Rechazo) => {
      if (rechazo?.errores?.length) {
        rechazo.errores.forEach((e) =>
          setError(campoServidorAFormulario(e.campo) as Path<SolicitudPedido>, { message: e.mensaje }),
        );
      } else if (rechazo?.status === 404) {
        setError('asesora', { message: 'La asesora no existe o no pertenece a tu zona.' });
      } else {
        setError('root.servidor', { message: rechazo?.mensaje ?? 'No se pudo registrar el pedido. Intenta de nuevo.' });
      }
      setIntentoFallido((n) => n + 1);
    },
    [setError],
  );

  const registrar = async (datos: SolicitudPedido) => {
    setAvisoCola('');
    setEnviando(true);
    const r = await cola.agregar(esquemaPedido.cast(datos) as SolicitudPedido);
    setEnviando(false);
    if (r.tipo === 'rechazado') return aplicarRechazo(r.rechazo);

    reset({ asesora: '', lineas: [lineaVacia] });
    if (r.tipo === 'registrado') {
      setConfirmado(r.pedido);
      alRegistrar(r.pedido);
    } else {
      setAvisoCola(`El pedido de ${datos.asesora} quedó en la cola de envío. Puedes registrar el siguiente.`);
      setFocus('asesora');
    }
  };

  const corregir = (item: PedidoEnCola) => {
    cola.eliminar(item.clave);
    reset(item.solicitud);
    aplicarRechazo(item.rechazo);
  };

  const [porEliminar, setPorEliminar] = useState<PedidoEnCola | null>(null);

  const listaErrores = aplanarErrores(errors);
  const descripcion = (campo: string) => (listaErrores.some((e) => e.campo === campo) ? `${idCampo(campo)}-error` : undefined);
  const mensaje = (campo: string) => listaErrores.find((e) => e.campo === campo)?.mensaje;

  return (
    <>
      <section aria-labelledby="titulo-formulario" className="tarjeta">
        <h2 id="titulo-formulario">Nuevo pedido</h2>

        <AlertaRechazos cola={cola.cola} />

        <ResumenErrores errores={listaErrores} intento={intentoFallido} />

        <form noValidate onSubmit={handleSubmit(registrar, () => setIntentoFallido((n) => n + 1))}>
          <fieldset disabled={enviando}>
            <legend className="visualmente-oculto">Datos del pedido</legend>
            <div className="campo">
              <label htmlFor={idCampo('asesora')}>Código de la asesora</label>
              <input
                id={idCampo('asesora')}
                {...campoAsesora}
                onChange={alEscribirAsesora}
                placeholder="AS-00000"
                maxLength={8}
                pattern="AS-[0-9]{5}"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={!!mensaje('asesora')}
                aria-describedby={descripcion('asesora')}
              />
              {mensaje('asesora') && (
                <p id={`${idCampo('asesora')}-error`} className="error">
                  {mensaje('asesora')}
                </p>
              )}
            </div>

            <h3>
              Líneas ({fields.length} de {MAX_LINEAS})
            </h3>
            {mensaje('lineas') && <p className="error">{mensaje('lineas')}</p>}
            <datalist id="productos-campana">
              {PRODUCTOS_CAMPANA.map((p) => (
                <option key={p.codigo} value={p.codigo} label={`${p.codigo} · ${p.descripcion}`} />
              ))}
            </datalist>
            <ol className="lineas">
              {fields.map((field, i) => (
                <li key={field.id} className="linea">
                  <div className="linea-encabezado">
                    <span className="linea-titulo" aria-hidden="true">
                      Línea {i + 1}
                    </span>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        className="boton-icono"
                        onClick={() => remove(i)}
                        aria-label={`Quitar línea ${i + 1}`}
                      >
                        <IconoBasura />
                      </button>
                    )}
                  </div>
                  <div className="campo">
                    <label htmlFor={idCampo(`lineas.${i}.producto`)}>
                      Producto<span className="visualmente-oculto">, línea {i + 1}</span>
                    </label>
                    <input
                      id={idCampo(`lineas.${i}.producto`)}
                      {...register(`lineas.${i}.producto`)}
                      list="productos-campana"
                      placeholder="Código o nombre"
                      autoComplete="off"
                      aria-invalid={!!mensaje(`lineas.${i}.producto`)}
                      aria-describedby={[descripcion(`lineas.${i}.producto`), `${idCampo(`lineas.${i}.producto`)}-nombre`]
                        .filter(Boolean)
                        .join(' ')}
                    />
                    {mensaje(`lineas.${i}.producto`) && (
                      <p id={`${idCampo(`lineas.${i}.producto`)}-error`} className="error">
                        {mensaje(`lineas.${i}.producto`)}
                      </p>
                    )}
                    <NombreProducto
                      id={`${idCampo(`lineas.${i}.producto`)}-nombre`}
                      codigo={lineasActuales?.[i]?.producto}
                      oculto={!!mensaje(`lineas.${i}.producto`)}
                    />
                  </div>
                  <div className="campo cantidad">
                    <label htmlFor={idCampo(`lineas.${i}.cantidad`)}>
                      Cantidad<span className="visualmente-oculto">, línea {i + 1}</span>
                    </label>
                    <input
                      id={idCampo(`lineas.${i}.cantidad`)}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={MAX_DIGITOS_CANTIDAD}
                      autoComplete="off"
                      {...registrarCantidad(i)}
                      aria-invalid={!!mensaje(`lineas.${i}.cantidad`)}
                      aria-describedby={descripcion(`lineas.${i}.cantidad`)}
                    />
                    {mensaje(`lineas.${i}.cantidad`) && (
                      <p id={`${idCampo(`lineas.${i}.cantidad`)}-error`} className="error">
                        {mensaje(`lineas.${i}.cantidad`)}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            <div className="acciones">
              <button
                type="button"
                className="secundario"
                onClick={() => append(lineaVacia)}
                disabled={fields.length >= MAX_LINEAS}
              >
                Agregar línea
              </button>
              <button type="submit">Registrar pedido</button>
            </div>
          </fieldset>
        </form>

        <div role="status" aria-live="polite" className="estado-envio">
          {enviando && <p>Enviando pedido…</p>}
          {avisoCola && <p className="aviso">{avisoCola}</p>}
        </div>

        <ConfirmacionPedido
          pedido={confirmado}
          alCerrar={() => {
            setConfirmado(null);
            setFocus('asesora');
          }}
        />
      </section>

      <ColaPendientes
        cola={cola.cola}
        sinConexion={cola.sinConexion}
        registrados={cola.registradosDesdeCola}
        alEliminar={setPorEliminar}
        alCorregir={corregir}
        alReintentar={() => void cola.reintentar()}
      />

      <ConfirmarEliminacion
        item={porEliminar}
        alConfirmar={(item) => cola.eliminar(item.clave)}
        alCerrar={() => setPorEliminar(null)}
      />
    </>
  );
}

function NombreProducto({ id, codigo, oculto }: { id: string; codigo?: string; oculto: boolean }) {
  const escrito = codigo?.trim();
  const nombre = nombreProducto(escrito);
  return (
    <p id={id} className={nombre ? 'ayuda' : 'ayuda advertencia'} aria-live="polite">
      {!escrito || oculto ? '' : (nombre ?? 'Código no encontrado en el catálogo de la campaña.')}
    </p>
  );
}
