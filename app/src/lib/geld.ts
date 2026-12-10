/** Euro-Betrag aus Cent, deutsches Format: 1.234,56 € */
export function euro(cent: number): string {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cent / 100);
}
