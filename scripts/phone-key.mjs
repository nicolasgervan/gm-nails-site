// Duplicado intencional de phoneKey (src/lib/customers.ts) en JavaScript puro:
// los scripts corren con type stripping de Node, que no resuelve imports relativos
// sin extensión como los de src/lib. tests/customers.test.ts verifica que ambas
// implementaciones coinciden en una tabla de casos.
import { whatsappNumber } from "../src/lib/whatsapp.ts";

export function phoneKey(raw) {
  const wa = whatsappNumber(raw);
  if (wa) return wa;
  const digits = raw.replace(/\D/g, "");
  return digits || raw.trim();
}
