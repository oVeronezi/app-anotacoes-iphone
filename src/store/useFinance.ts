import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { chaveDoMes, somarMeses } from '@/utils/month';

export type Item = {
  id: string;
  titulo: string;
  valor: number; // centavos
  data?: string; // "2026-10-30"; opcional
};

export type Compra = Item & {
  comprado: boolean;
};

export type Pagamento = {
  id: string;
  valor: number; // centavos
  data?: string; // "2026-10-30"; opcional
};

export type Conta = Item & {
  pagamentos: Pagamento[];
};

export type Mes = {
  salario: number; // centavos
  fixos: Item[];
  variaveis: Item[];
};

export type Dados = {
  meses: Record<string, Mes>; // chave = "2026-11"
  compras: Compra[]; // fora dos meses: lista única
  contas: Conta[]; // fora dos meses: dívidas pagas aos poucos
};

export type Secao = 'fixos' | 'variaveis' | 'compras' | 'contas';

type ItemEditado = { titulo: string; valor: number; data?: string };

type Estado = Dados & {
  mesAtual: string;
  ultimoBackup: string | null; // ISO
  irParaMes: (delta: number) => void;
  setSalario: (centavos: number) => void;
  salvarItem: (secao: Secao, dados: ItemEditado, origem?: { secao: Secao; id: string }) => void;
  removerItem: (secao: Secao, id: string) => void;
  removerItens: (secao: Secao, ids: string[]) => void;
  alternarComprado: (id: string) => void;
  salvarPagamento: (contaId: string, valor: number, data: string | undefined, id?: string) => void;
  removerPagamento: (contaId: string, id: string) => void;
  copiarDoMesAnterior: () => void;
  importar: (dados: Dados) => void;
  marcarBackup: () => void;
};

export const MES_VAZIO: Mes = { salario: 0, fixos: [], variaveis: [] };

const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Troca a data de um item/pagamento; sem data, o campo nem vai para o que é salvo. */
function comData<T extends { data?: string }>(obj: T, data: string | undefined): T {
  const { data: _antiga, ...resto } = obj;
  return (data ? { ...resto, data } : resto) as T;
}

export const soma = (itens: Item[]) => itens.reduce((total, item) => total + item.valor, 0);

export const totalPago = (conta: Conta) =>
  conta.pagamentos.reduce((total, p) => total + p.valor, 0);

/** Quanto ainda falta pagar (pode ser negativo se pagou a mais). */
export const falta = (conta: Conta) => conta.valor - totalPago(conta);

export const mesVazio = (mes: Mes | undefined) =>
  !mes || (mes.salario === 0 && mes.fixos.length === 0 && mes.variaveis.length === 0);

// Na exportação estática (Node) não existe localStorage.
const semArmazenamento: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

// Se o navegador bloquear o armazenamento, o persist nunca termina de carregar e a tela
// fica vazia; aqui o erro vira "sem dados salvos" e o app abre mesmo assim.
const armazenamentoSeguro: StateStorage = {
  getItem: (nome) => AsyncStorage.getItem(nome).catch(() => null),
  setItem: (nome, valor) => AsyncStorage.setItem(nome, valor).catch(() => {}),
  removeItem: (nome) => AsyncStorage.removeItem(nome).catch(() => {}),
};

export const useFinance = create<Estado>()(
  persist(
    (set, get) => {
      const alterarMes = (alterar: (mes: Mes) => Mes) =>
        set((s) => ({
          meses: { ...s.meses, [s.mesAtual]: alterar(s.meses[s.mesAtual] ?? MES_VAZIO) },
        }));

      const alterarConta = (id: string, alterar: (conta: Conta) => Conta) =>
        set((s) => ({ contas: s.contas.map((c) => (c.id === id ? alterar(c) : c)) }));

      const tirarItens = (secao: Secao, ids: string[]) => {
        const fora = new Set(ids);
        if (secao === 'compras') {
          set((s) => ({ compras: s.compras.filter((c) => !fora.has(c.id)) }));
        } else if (secao === 'contas') {
          set((s) => ({ contas: s.contas.filter((c) => !fora.has(c.id)) }));
        } else {
          alterarMes((mes) => ({ ...mes, [secao]: mes[secao].filter((i) => !fora.has(i.id)) }));
        }
      };

      const tirarItem = (secao: Secao, id: string) => tirarItens(secao, [id]);

      return {
        meses: {},
        compras: [],
        contas: [],
        mesAtual: chaveDoMes(),
        ultimoBackup: null,

        irParaMes: (delta) => set((s) => ({ mesAtual: somarMeses(s.mesAtual, delta) })),

        setSalario: (centavos) => alterarMes((mes) => ({ ...mes, salario: centavos })),

        salvarItem: (secao, { data, ...dados }, origem) => {
          const editar = <T extends Item>(i: T): T => comData({ ...i, ...dados }, data);
          // Editando sem trocar de seção: atualiza no lugar.
          if (origem && origem.secao === secao) {
            if (secao === 'compras') {
              set((s) => ({
                compras: s.compras.map((c) => (c.id === origem.id ? editar(c) : c)),
              }));
            } else if (secao === 'contas') {
              alterarConta(origem.id, editar);
            } else {
              alterarMes((mes) => ({
                ...mes,
                [secao]: mes[secao].map((i) => (i.id === origem.id ? editar(i) : i)),
              }));
            }
            return;
          }
          if (origem) tirarItem(origem.secao, origem.id);
          const novo = comData<Item>({ id: origem?.id ?? novoId(), ...dados }, data);
          if (secao === 'compras') {
            set((s) => ({ compras: [...s.compras, { ...novo, comprado: false }] }));
          } else if (secao === 'contas') {
            set((s) => ({ contas: [...s.contas, { ...novo, pagamentos: [] }] }));
          } else {
            alterarMes((mes) => ({ ...mes, [secao]: [...mes[secao], novo] }));
          }
        },

        removerItem: tirarItem,

        removerItens: tirarItens,

        alternarComprado: (id) =>
          set((s) => ({
            compras: s.compras.map((c) => (c.id === id ? { ...c, comprado: !c.comprado } : c)),
          })),

        salvarPagamento: (contaId, valor, data, id) =>
          alterarConta(contaId, (c) => ({
            ...c,
            pagamentos: id
              ? c.pagamentos.map((p) => (p.id === id ? comData({ ...p, valor }, data) : p))
              : [...c.pagamentos, comData<Pagamento>({ id: novoId(), valor }, data)],
          })),

        removerPagamento: (contaId, id) =>
          alterarConta(contaId, (c) => ({
            ...c,
            pagamentos: c.pagamentos.filter((p) => p.id !== id),
          })),

        copiarDoMesAnterior: () => {
          const { meses, mesAtual } = get();
          const anterior = meses[somarMeses(mesAtual, -1)];
          if (!anterior) return;
          alterarMes((mes) => ({
            ...mes,
            salario: anterior.salario,
            // A data do mês anterior não vale para este: copia sem data.
            fixos: [
              ...mes.fixos,
              ...anterior.fixos.map((f) => comData({ ...f, id: novoId() }, undefined)),
            ],
          }));
        },

        importar: (dados) => set({ meses: dados.meses, compras: dados.compras, contas: dados.contas }),

        marcarBackup: () => set({ ultimoBackup: new Date().toISOString() }),
      };
    },
    {
      name: 'financas',
      version: 2,
      // v1 não tinha contas.
      migrate: (salvo, versao) => {
        const estado = salvo as Partial<Dados>;
        return versao < 2 ? { ...estado, contas: [] } : estado;
      },
      storage: createJSONStorage(() =>
        typeof window === 'undefined' ? semArmazenamento : armazenamentoSeguro,
      ),
      partialize: (s) => ({
        meses: s.meses,
        compras: s.compras,
        contas: s.contas,
        ultimoBackup: s.ultimoBackup,
      }),
    },
  ),
);

export function useMes(): Mes {
  return useFinance((s) => s.meses[s.mesAtual] ?? MES_VAZIO);
}

/** true depois que os dados salvos no aparelho foram carregados. */
export function useCarregado(): boolean {
  return useSyncExternalStore(
    useFinance.persist.onFinishHydration,
    useFinance.persist.hasHydrated,
    () => false,
  );
}

/**
 * Confere se um objeto lido de um arquivo de backup tem o formato de Dados.
 * Backups antigos não têm `contas`; quem chama usa [] nesse caso.
 */
export function validarDados(
  valor: unknown,
): valor is Omit<Dados, 'contas'> & { contas?: Conta[] } {
  if (!valor || typeof valor !== 'object') return false;
  const { meses, compras, contas = [] } = valor as Partial<Dados>;
  const itemOk = (i: unknown) =>
    !!i &&
    typeof (i as Item).id === 'string' &&
    typeof (i as Item).titulo === 'string' &&
    ['undefined', 'string'].includes(typeof (i as Item).data) &&
    Number.isInteger((i as Item).valor);
  const pagamentoOk = (p: unknown) =>
    !!p &&
    typeof (p as Pagamento).id === 'string' &&
    ['undefined', 'string'].includes(typeof (p as Pagamento).data) &&
    Number.isInteger((p as Pagamento).valor);
  if (!meses || typeof meses !== 'object' || !Array.isArray(compras) || !Array.isArray(contas)) {
    return false;
  }
  return (
    compras.every((c) => itemOk(c) && typeof c.comprado === 'boolean') &&
    contas.every((c) => itemOk(c) && Array.isArray(c.pagamentos) && c.pagamentos.every(pagamentoOk)) &&
    Object.values(meses).every(
      (m) =>
        !!m &&
        Number.isInteger(m.salario) &&
        Array.isArray(m.fixos) &&
        Array.isArray(m.variaveis) &&
        m.fixos.every(itemOk) &&
        m.variaveis.every(itemOk),
    )
  );
}
