import { useTranslation } from 'react-i18next';

import { Screen } from '@/ui/Screen';

export default function Placeholder() {
  const { t } = useTranslation();
  return <Screen title={t('tabs.home')}>{null}</Screen>;
}
