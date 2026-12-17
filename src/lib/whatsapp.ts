// Normaliza teléfonos argentinos escritos libremente al formato de wa.me:
// solo dígitos, móviles con 549 + área + número, sin 0 inicial ni 15. Best-effort: null si no cierra.
export function whatsappNumber(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);

  if (digits.startsWith("549")) {
    // ya está en formato internacional móvil
  } else if (digits.startsWith("54")) {
    digits = `549${digits.slice(2)}`;
  } else {
    // número local: quitar 0 inicial y el 15 tras el código de área
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 12) {
      for (const areaLen of [2, 3, 4]) {
        const area = digits.slice(0, areaLen);
        const rest = digits.slice(areaLen);
        if (rest.startsWith("15") && area.length + rest.length - 2 === 10) {
          digits = area + rest.slice(2);
          break;
        }
      }
    }
    if (digits.length !== 10) return null;
    digits = `549${digits}`;
  }

  if (digits.length < 12 || digits.length > 13) return null;
  return digits;
}
