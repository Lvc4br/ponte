import { createFileRoute } from '@tanstack/react-router';
import { CatalogPage } from '@/components/cio-catalog';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'Tabelas de engenharia — CIO' },
    { name: 'description', content: 'Explore o catálogo técnico CIO com coleções e dados de engenharia sintéticos.' },
    { property: 'og:title', content: 'Tabelas de engenharia — CIO' },
    { property: 'og:description', content: 'Catálogo interativo de dados técnicos demonstrativos para EGT Engenharia.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: CatalogPage,
});