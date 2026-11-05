export function formatMoney(
  amount: number,
  currency: string,
  locale = "es-CL",
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "CLP" ? 0 : 2,
  }).format(amount);
}

export function formatNumber(value: number, locale = "es-CL") {
  return new Intl.NumberFormat(locale).format(value);
}
