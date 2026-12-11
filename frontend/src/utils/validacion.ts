import * as yup from 'yup';
import { MAX_CANTIDAD, MAX_LINEAS } from '../config/constants';

export const PATRON_ASESORA = /^AS-\d{5}$/;
export const PREFIJO_ASESORA = 'AS-';

export const esquemaPedido = yup.object({
  asesora: yup
    .string()
    .trim()
    .required('Ingresa el código de la asesora.')
    .matches(PATRON_ASESORA, 'Usa el formato AS- seguido de 5 dígitos.'),
  lineas: yup
    .array(
      yup.object({
        producto: yup.string().trim().required('Ingresa el código del producto.'),
        cantidad: yup
          .number()
          .typeError(`La cantidad debe ser un entero de 1 a ${MAX_CANTIDAD}.`)
          .integer(`La cantidad debe ser un entero de 1 a ${MAX_CANTIDAD}.`)
          .min(1, `La cantidad debe ser un entero de 1 a ${MAX_CANTIDAD}.`)
          .max(MAX_CANTIDAD, `La cantidad debe ser un entero de 1 a ${MAX_CANTIDAD}.`)
          .required(`La cantidad debe ser un entero de 1 a ${MAX_CANTIDAD}.`),
      }),
    )
    .min(1, 'Agrega al menos una línea.')
    .max(MAX_LINEAS, `Máximo ${MAX_LINEAS} líneas por pedido.`)
    .required(),
});

export const MAX_DIGITOS_CANTIDAD = 2;

export const soloDigitos = (valor: string) => valor.replace(/\D/g, '').slice(0, MAX_DIGITOS_CANTIDAD);

// Lleva lo escrito hacia AS-NNNNN: con dígitos antepone el prefijo; sin dígitos solo deja un inicio válido del prefijo.
export const formatoAsesora = (valor: string) => {
  const limpio = valor.toUpperCase().replace(/\s/g, '');
  const digitos = limpio.replace(/\D/g, '').slice(0, 5);
  if (digitos) return `${PREFIJO_ASESORA}${digitos}`;
  return PREFIJO_ASESORA.startsWith(limpio) ? limpio : '';
};

// El servidor nombra los campos como "lineas[1].cantidad"; el formulario como "lineas.1.cantidad".
export const campoServidorAFormulario = (campo: string) => campo.replace(/\[(\d+)\]/g, '.$1');

export const idCampo = (campo: string) => `campo-${campo.replace(/[.[\]]+/g, '-').replace(/-$/, '')}`;
