import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { saveLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/i18n';

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const currentLang = (SUPPORTED_LANGUAGES as readonly string[]).includes(i18n.language)
    ? (i18n.language as SupportedLanguage)
    : 'en';

  const handleChange = (value: string) => {
    const lang = value as SupportedLanguage;
    void i18n.changeLanguage(lang);
    saveLanguage(lang);
  };

  return (
    <Select value={currentLang} onValueChange={handleChange}>
      <SelectTrigger
        aria-label={t('language.selectAria')}
        className="w-[132px] gap-1.5"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="en">{t('language.en')}</SelectItem>
        <SelectItem value="hi">{t('language.hi')}</SelectItem>
        <SelectItem value="te">{t('language.te')}</SelectItem>
      </SelectContent>
    </Select>
  );
}
