import { createFileRoute } from '@tanstack/react-router';
import { AnalysisPage } from '@/components/cio-analysis';
export const Route = createFileRoute('/analise')({
  head: () => ({ meta: [{ title: 'Análise de engenharia — CIO' }, { name: 'description', content: 'Analise registros técnicos com quatro filtros numéricos independentes e estatísticas consistentes.' }, { property: 'og:title', content: 'Análise de engenharia — CIO' }, { property: 'og:description', content: 'Filtros e estatísticas sobre a mesma base técnica demonstrativa.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: AnalysisPage,
});