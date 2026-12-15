import { createFileRoute } from '@tanstack/react-router';
import { ReportsPage } from '@/components/cio-reports';
export const Route = createFileRoute('/relatorios')({
  head: () => ({ meta: [{ title: 'Relatórios técnicos — CIO' }, { name: 'description', content: 'Visualize relatórios exportados dos dados e filtros locais da análise de engenharia.' }, { property: 'og:title', content: 'Relatórios técnicos — CIO' }, { property: 'og:description', content: 'Prévia e exportação simulada de relatórios técnicos.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: ReportsPage,
});