/** Países donde puede operar una comunidad: fija moneda, zona horaria, idioma y escala de notas. */
export const countries = [
  { code: "CL", name: "Chile", currency: "CLP", timezone: "America/Santiago", locale: "es-CL" },
  { code: "AR", name: "Argentina", currency: "ARS", timezone: "America/Argentina/Buenos_Aires", locale: "es-AR" },
  { code: "BO", name: "Bolivia", currency: "BOB", timezone: "America/La_Paz", locale: "es-BO" },
  { code: "BR", name: "Brasil", currency: "BRL", timezone: "America/Sao_Paulo", locale: "pt-BR" },
  { code: "CO", name: "Colombia", currency: "COP", timezone: "America/Bogota", locale: "es-CO" },
  { code: "CR", name: "Costa Rica", currency: "CRC", timezone: "America/Costa_Rica", locale: "es-CR" },
  { code: "EC", name: "Ecuador", currency: "USD", timezone: "America/Guayaquil", locale: "es-EC" },
  { code: "SV", name: "El Salvador", currency: "USD", timezone: "America/El_Salvador", locale: "es-SV" },
  { code: "ES", name: "España", currency: "EUR", timezone: "Europe/Madrid", locale: "es-ES" },
  { code: "US", name: "Estados Unidos", currency: "USD", timezone: "America/New_York", locale: "es-US" },
  { code: "GT", name: "Guatemala", currency: "GTQ", timezone: "America/Guatemala", locale: "es-GT" },
  { code: "HN", name: "Honduras", currency: "HNL", timezone: "America/Tegucigalpa", locale: "es-HN" },
  { code: "MX", name: "México", currency: "MXN", timezone: "America/Mexico_City", locale: "es-MX" },
  { code: "NI", name: "Nicaragua", currency: "NIO", timezone: "America/Managua", locale: "es-NI" },
  { code: "PA", name: "Panamá", currency: "USD", timezone: "America/Panama", locale: "es-PA" },
  { code: "PY", name: "Paraguay", currency: "PYG", timezone: "America/Asuncion", locale: "es-PY" },
  { code: "PE", name: "Perú", currency: "PEN", timezone: "America/Lima", locale: "es-PE" },
  { code: "DO", name: "República Dominicana", currency: "DOP", timezone: "America/Santo_Domingo", locale: "es-DO" },
  { code: "UY", name: "Uruguay", currency: "UYU", timezone: "America/Montevideo", locale: "es-UY" },
  { code: "VE", name: "Venezuela", currency: "USD", timezone: "America/Caracas", locale: "es-VE" },
] as const;

export type CountryCode = (typeof countries)[number]["code"];

export const countryCodes = countries.map((country) => country.code) as [CountryCode, ...CountryCode[]];

export function countryByCode(code: string) {
  return countries.find((country) => country.code === code);
}
