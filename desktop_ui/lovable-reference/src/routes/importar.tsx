import { createFileRoute } from '@tanstack/react-router';
import { ImportPage } from '@/components/cio-import';
export const Route = createFileRoute('/importar')({
  head: () => ({ meta: [{ title: 'Importar dados — CIO' }, { name: 'description', content: 'Simule a importação de tabelas técnicas com prévia, mapeamento e validação.' }, { property: 'og:title', content: 'Importar dados — CIO' }, { property: 'og:description', content: 'Importação local de dados sintéticos em seis etapas.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: ImportPage,
});