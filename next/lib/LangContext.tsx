'use client';
import { createContext, useContext, useState, ReactNode } from 'react';
import { Lang, t } from './i18n';

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  tr: (k: string) => string;
}

const LangContext = createContext<LangCtx>({
  lang: 'ru',
  setLang: () => {},
  tr: (k) => k,
});

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('ps_lang') as Lang) || 'ru';
    }
    return 'ru';
  });

  const setLangPersist = (l: Lang) => {
    setLang(l);
    if (typeof window !== 'undefined') localStorage.setItem('ps_lang', l);
  };

  return (
    <LangContext.Provider value={{ lang, setLang: setLangPersist, tr: (k) => t(lang, k as Parameters<typeof t>[1]) }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
