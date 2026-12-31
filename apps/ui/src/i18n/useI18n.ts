import { useCallback } from 'react';
import { translate, type MessageKey, type MessageParams } from './index';
import { useFactoryStore } from '@/store/factoryStore';

export function useI18n() {
  const locale = useFactoryStore((s) => s.locale);
  const setLocale = useFactoryStore((s) => s.setLocale);
  const t = useCallback(
    (key: MessageKey, params?: MessageParams) => translate(locale, key, params),
    [locale],
  );
  return { locale, setLocale, t };
}
