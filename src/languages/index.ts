import type { LangCode, LanguagePack } from '../types';
import { enPack } from './en';
import { ptBRPack } from './ptBR';
import { arzPack } from './arz';

export const LANGUAGE_PACKS: Record<LangCode, LanguagePack> = {
  en: enPack,
  'pt-BR': ptBRPack,
  arz: arzPack,
};

export const LANG_ORDER: LangCode[] = ['en', 'pt-BR', 'arz'];
