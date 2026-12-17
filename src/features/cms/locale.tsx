import { createContext, useContext, type ReactNode } from "react";
import { EN_MESSAGES, MESSAGES, type Locale, type MessageKey } from "../../i18n/messages";

interface LocaleContextValue {
  locale: Locale;
  t: Record<MessageKey, string>;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  t: EN_MESSAGES,
});

export function CmsLocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <LocaleContext.Provider value={{ locale, t: MESSAGES[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
