const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const fecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' });

export const formatoPesos = (valor: number) => pesos.format(valor);
export const formatoFecha = (iso: string) => fecha.format(new Date(iso));
