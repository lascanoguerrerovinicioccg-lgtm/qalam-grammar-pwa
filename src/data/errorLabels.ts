export const ERROR_LABELS: Record<string, string> = {
  // English
  en_sujeto_omitido: 'Sujeto omitido (falta "it")',
  en_be_vs_have: 'Confusión be vs have',
  en_auxiliar_do_did: 'Auxiliar do / does / did',
  en_prep_in_on_at: 'Preposiciones in / on / at',
  en_make_vs_do: 'Elección make vs do',
  en_for_since_pp: 'Present Perfect: for vs since',
  en_condicional_2: 'Segundo condicional (if + pasado)',
  en_pregunta_indirecta: 'Orden en pregunta indirecta',
  en_orden_adjetivo: 'Orden de adjetivos',
  en_gerundio_infinitivo: 'Gerundio (-ing) vs infinitivo (to)',
  en_much_many_few: 'Contables vs incontables',
  en_used_to: 'Hábito pasado (used to)',
  // PT-BR
  pt_contraccion_em: 'Contracción con "em" (no/na)',
  pt_contraccion_de: 'Contracción con "de" (do/da/dele)',
  pt_gostar_de: 'Preposición obligatoria en "gostar de"',
  pt_a_gente_conc: 'Concordancia con "a gente"',
  pt_ir_para_vs_a: 'Uso brasileño "ir para" (pra/pro)',
  pt_gerundio_br: 'Gerundio brasileño (estar + -ndo)',
  pt_futuro_subjuntivo: 'Futuro del subjuntivo (quando/se)',
  pt_falso_amigo: 'Falso amigo español–portugués',
  pt_ter_existencial: 'Uso existencial de "ter" (haber)',
  pt_por_para: 'Distinción por vs para',
  pt_pronome_proclise: 'Posición de pronombres (me/te/se)',
  pt_artigo_nome: 'Artículo antes de nombres propios',
  // Egyptian Arabic
  arz_sin_copula: 'Oración nominal sin "ser"',
  arz_prefijo_bi: 'Prefijo بـ (presente habitual)',
  arz_negacion_mish: 'Negación مِش (adjetivos / عايز)',
  arz_prefijo_ha: 'Prefijo حـ/هـ (futuro)',
  arz_negacion_ma_sh: 'Negación verbal ما...ش',
  arz_posesion_3and: 'Posesión con عَنْد',
  arz_orden_pregunta: 'Interrogativo al final',
  arz_demostrativo_pos: 'Demostrativo después del sustantivo',
  arz_pasado_basico: 'Conjugación en pasado cotidiano',
  arz_ayez_verbo: 'Querer (عايز) + subjuntivo sin "to"',
  arz_fii_existencial: 'Existencial فِي / مَفِيش',
  arz_idafa: 'Posesión directa (idafa)',
};

export function formatErrorTag(tag: string | undefined): string {
  if (!tag) return 'Patrón gramatical';
  if (tag.startsWith('custom_')) return 'Regla propia';
  return ERROR_LABELS[tag] ?? tag.replace(/_/g, ' ');
}
