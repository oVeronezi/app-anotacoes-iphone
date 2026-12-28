import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icone } from '@/components/Icone';
import { cores, fontes, tipo } from '@/theme';
import { campoParaISO, digitosParaCampoData, hojeCampo } from '@/utils/date';

/**
 * Lê o campo de data: vazio -> undefined (sem data), válido -> "2026-10-30",
 * inválido ou incompleto -> null.
 */
export const lerCampoData = (campo: string): string | undefined | null =>
  campo ? campoParaISO(campo) : undefined;

type Props = {
  valor: string; // "DD/MM/AAAA" (ou parte dele)
  onChange: (valor: string) => void;
  onSubmit?: () => void;
};

/** Campo "Data (opcional)" com máscara DD/MM/AAAA, atalho "Hoje" e botão para limpar. */
export function CampoData({ valor, onChange, onSubmit }: Props) {
  return (
    <>
      <Text style={styles.rotulo}>Data (opcional)</Text>
      <View style={styles.campo}>
        <TextInput
          value={valor}
          onChangeText={(t) => onChange(digitosParaCampoData(t))}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={cores.textoSecundario}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={10}
          style={styles.campoTexto}
          onSubmitEditing={onSubmit}
          accessibilityLabel="Data (opcional)"
        />
        {valor ? (
          <Pressable onPress={() => onChange('')} hitSlop={12} accessibilityLabel="Limpar data">
            <Icone nome="fechar" cor={cores.textoSecundario} tamanho={18} />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => onChange(hojeCampo())}
            hitSlop={8}
            style={styles.hoje}
            accessibilityRole="button"
            accessibilityLabel="Usar a data de hoje">
            <Text style={styles.hojeTexto}>Hoje</Text>
          </Pressable>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  rotulo: { ...tipo.rotulo, color: cores.textoSecundario, marginTop: 8 },
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: cores.fundo,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  campoTexto: {
    ...tipo.valor,
    flex: 1,
    fontSize: 17,
    paddingVertical: 12,
    outlineStyle: 'none',
  } as object,
  hoje: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.rosa,
  },
  hojeTexto: { fontFamily: fontes.medium, fontSize: 13, color: cores.rosa },
});
