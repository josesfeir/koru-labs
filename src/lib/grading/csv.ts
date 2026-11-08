/**
 * Celda CSV segura: entre comillas y sin fórmulas. Un nombre como `=HYPERLINK(...)`
 * se ejecutaría al abrir el archivo en Excel, así que se antepone un apóstrofo.
 */
export function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function csvRow(values: string[]) {
  return values.map(csvCell).join(";");
}
