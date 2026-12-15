/** Só os dígitos digitados (máx. 8) com a máscara "DD/MM/AAAA": "3010" -> "30/10". */
export function digitosParaCampoData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "30/10/2026" -> "2026-10-30"; null se a data estiver incompleta ou não existir. */
export function campoParaISO(campo: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(campo);
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) {
    return null;
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** "2026-10-30" -> "30/10/2026" */
export const dataBR = (iso: string) => iso.split('-').reverse().join('/');

/** Valor do campo de data: "2026-10-30" -> "30/10/2026"; sem data, campo vazio. */
export const isoParaCampo = (iso?: string) => (iso ? dataBR(iso) : '');

/** Data local de hoje no formato do campo, "30/10/2026". */
export function hojeCampo(): string {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
