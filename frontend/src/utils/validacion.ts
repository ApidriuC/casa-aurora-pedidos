import * as yup from 'yup';
import { MAX_CANTIDAD, MAX_LINEAS } from '../config/constants';

export const esquemaPedido = yup.object({
  asesora: yup
    .string()
    .trim()
    .required('Ingresa el código de la asesora.')
    .matches(/^AS-\d{5}$/, 'Usa el formato AS- seguido de 5 dígitos.'),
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

export const MAX_DIGITOS_CANTIDAD = 5;

export const soloDigitos = (valor: string) => valor.replace(/\D/g, '').slice(0, MAX_DIGITOS_CANTIDAD);

// El servidor nombra los campos como "lineas[1].cantidad"; el formulario como "lineas.1.cantidad".
export const campoServidorAFormulario = (campo: string) => campo.replace(/\[(\d+)\]/g, '.$1');

export const idCampo = (campo: string) => `campo-${campo.replace(/[.[\]]+/g, '-').replace(/-$/, '')}`;
