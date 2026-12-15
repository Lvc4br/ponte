import { createFileRoute } from '@tanstack/react-router';
import { PreferencesPage } from '@/components/cio-preferences';
export const Route = createFileRoute('/preferencias')({
  head: () => ({ meta: [{ title: 'Preferências — CIO' }, { name: 'description', content: 'Personalize o tema, densidade, navegação e contraste da estação CIO.' }, { property: 'og:title', content: 'Preferências — CIO' }, { property: 'og:description', content: 'Seu ambiente de trabalho técnico do seu jeito.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: PreferencesPage,
});