import { Link, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Table2, Upload, ChartNoAxesCombined, FileText, Settings2, PanelLeft, ChevronDown, CircleHelp, Sun, Moon, Monitor, ArrowUpRight, Database, ShieldCheck, X, Command, ChevronsLeft } from 'lucide-react';
import { Toaster } from 'sonner';
import { useDemo } from './cio-context';
import { IconButton, Modal, Button, Badge } from './cio-ui';
const navigation = [
  { title: 'Tabelas de engenharia', to: '/', icon: Table2 },
  { title: 'Importar dados', to: '/importar', icon: Upload },
  { title: 'Análise de engenharia', to: '/analise', icon: ChartNoAxesCombined },
  { title: 'Relatórios', to: '/relatorios', icon: FileText },
  { title: 'Preferências', to: '/preferencias', icon: Settings2 },
] as const;
export function CioShell({ children }: { children: React.ReactNode }) {
  const { preferences, setPreferences, ready, loadError, reloadWorkspace, tables } = useDemo();
  const path = useRouterState({ select: s => s.location.pathname });
  const [help, setHelp] = useState(false); const [profile, setProfile] = useState(false); const [themes, setThemes] = useState(false);
  const current = navigation.find(n => n.to === path) ?? navigation[0];
  const cycleSidebar = () => setPreferences(p => ({ ...p, sidebar: p.sidebar === 'expanded' ? 'compact' : p.sidebar === 'compact' ? 'hidden' : 'expanded' }));
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === '?' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); setHelp(true); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); setPreferences(p => ({ ...p, sidebar: p.sidebar === 'expanded' ? 'compact' : 'expanded' })); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.querySelector<HTMLInputElement>('[data-global-search]')?.focus(); }
      if (e.key === 'Escape') { setThemes(false); setProfile(false); }
    }; window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener);
  }, [setPreferences]);
  return <div className={`app-shell sidebar-${preferences.sidebar} density-${preferences.density}`} data-testid={ready ? 'cio-ready' : 'cio-loading'}>
    <aside className="sidebar"><Link to="/" className="brand" aria-label="CIO início"><span className="cio-wordmark">cio<span>.</span></span><span className="brand-subtitle">ENGENHARIA · DADOS</span></Link>
      <div className="sidebar-section">ESTAÇÃO DE TRABALHO</div><nav aria-label="Navegação principal">{navigation.map(({ title, to, icon: Icon }, i) => <Link key={to} to={to} className={`nav-item ${path === to ? 'active' : ''} ${i === 4 ? 'preferences-nav' : ''}`} title={title}><Icon size={19}/><span>{title}</span>{path === to && <span className="nav-active-dot"/>}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="local-card"><span className="local-card-icon"><Database size={19}/></span><div><strong>Estação local</strong><p>Seus dados, neste computador</p></div><span className="connection-dot"/></div><div className="session-info"><ShieldCheck size={13}/><span>Base SQLite local</span></div><div className="sidebar-brand"><span>EGT<span className="egt-divider">/</span>Engenharia</span><small>ESTAÇÃO LOCAL</small></div><button className="sidebar-collapse" onClick={cycleSidebar} title="Alternar barra lateral"><ChevronsLeft size={16}/><span>Recolher menu</span><kbd>⌘ B</kbd></button></div>
    </aside>
    <div className="app-main"><header className="topbar"><div className="topbar-left"><IconButton label="Alternar barra lateral" onClick={cycleSidebar}><PanelLeft size={18}/></IconButton><span className="topbar-divider"/><span className="topbar-page">{current.title}</span></div><div className="topbar-right"><span className="local-indicator"><span className="connection-dot"/>Base local <span className="topbar-divider"/> <span className="muted">SQLite</span></span><div className="popover-wrap"><IconButton label="Alterar tema" onClick={() => { setThemes(!themes); setProfile(false); }}>{preferences.theme === 'dark' ? <Moon size={18}/> : <Sun size={18}/>}</IconButton>{themes && <div className="small-menu">{([{ value: 'light', label: 'Claro', icon: Sun }, { value: 'dark', label: 'Escuro', icon: Moon }, { value: 'system', label: 'Sistema', icon: Monitor }] as const).map(({ value, label, icon: Icon }) => <button key={value} onClick={() => { setPreferences(p => ({ ...p, theme: value })); setThemes(false); }}><Icon size={16}/>{label}{preferences.theme === value && <span className="connection-dot"/>}</button>)}</div>}</div><IconButton label="Ajuda e atalhos" onClick={() => setHelp(true)}><CircleHelp size={18}/></IconButton><span className="topbar-divider"/><div className="popover-wrap"><button className="profile-button" aria-label="Menu do perfil" onClick={() => { setProfile(!profile); setThemes(false); }}><span className="avatar">EG</span><span className="profile-name">Estação local</span><ChevronDown size={13}/></button>{profile && <div className="small-menu profile-menu"><strong>Estação local</strong><p>Dados locais · sem conexão externa</p><Link to="/preferencias" onClick={() => setProfile(false)}><Settings2 size={15}/>Preferências</Link><button onClick={() => { setHelp(true); setProfile(false); }}><CircleHelp size={15}/>Sobre o CIO</button></div>}</div></div></header>
      <main className={`page-content ${path === '/analise' ? 'analysis-page' : ''}`}>{ready ? children : <div className="empty-state"><strong>{loadError ? 'Falha ao abrir a base local' : 'Conectando à base local...'}</strong><p>{loadError || 'O CIO está carregando os dados do SQLite deste computador.'}</p>{loadError && <button className="btn btn-secondary" onClick={() => void reloadWorkspace()}>Tentar novamente</button>}</div>}</main>
      <footer className="app-footer"><span><span className="connection-dot"/> Tudo pronto <span className="footer-separator">|</span> {tables.length} tabelas na base local</span><span>Dados locais · Nenhuma conexão externa <span className="footer-separator">|</span> CIO v0.4.0</span></footer>
    </div>
    <Modal open={help} onClose={() => setHelp(false)} title="Sua estação de dados técnicos" description="CIO — Catálogo de Informações de Obras"><Badge tone="green">Estação local interativa</Badge><p>Consulte, crie e edite tabelas técnicas, importe arquivos CSV ou XLSX automaticamente, aplique filtros de engenharia e gere relatórios. Crie tabelas e colunas manualmente ou importe planilhas; os registros permanecem no SQLite deste computador.</p><div className="help-steps"><div><Table2 size={19}/><span><strong>1. Explore a base</strong><small>Consulte e organize as tabelas técnicas.</small></span></div><div><Upload size={19}/><span><strong>2. Importe ou crie uma tabela</strong><small>Importe CSV/XLSX com identificação automática e confirmação única.</small></span></div><div><ChartNoAxesCombined size={19}/><span><strong>3. Analise e gere relatórios</strong><small>Os mesmos critérios acompanham os resultados.</small></span></div></div><div className="shortcut-list"><span>Buscar na página <kbd>Ctrl/⌘ K</kbd></span><span>Alternar menu <kbd>Ctrl/⌘ B</kbd></span><span>Abrir ajuda <kbd>?</kbd></span><span>Fechar janela <kbd>Esc</kbd></span></div><Button variant="primary" onClick={() => setHelp(false)}>Entendi, vamos explorar<ArrowUpRight size={15}/></Button></Modal>
    <Toaster position="bottom-right" richColors closeButton theme={preferences.theme === 'dark' ? 'dark' : 'light'}/>
  </div>;
}