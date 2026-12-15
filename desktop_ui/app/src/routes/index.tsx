import { createFileRoute } from '@tanstack/react-router';
import { CatalogPage } from '@/components/cio-catalog';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Tabelas de engenharia — CIO' },
    { name: 'description', content: 'Consulte e organize tabelas técnicas armazenadas localmente no CIO.' },
    { property: 'og:title', content: 'Tabelas de engenharia — CIO' },
    { property: 'og:description', content: 'Catálogo local de dados técnicos de engenharia da EGT.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: CatalogPage,
});