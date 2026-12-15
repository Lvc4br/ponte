/* eslint-disable */
// @ts-nocheck
import { Route as rootRouteImport } from "./routes/__root";
import { Route as IndexRouteImport } from "./routes/index";
import { Route as AnaliseRouteImport } from "./routes/analise";
import { Route as ImportarRouteImport } from "./routes/importar";
import { Route as PreferenciasRouteImport } from "./routes/preferencias";
import { Route as RelatoriosRouteImport } from "./routes/relatorios";

const IndexRoute = IndexRouteImport.update({ id: "/", path: "/", getParentRoute: () => rootRouteImport } as any);
const AnaliseRoute = AnaliseRouteImport.update({ id: "/analise", path: "/analise", getParentRoute: () => rootRouteImport } as any);
const ImportarRoute = ImportarRouteImport.update({ id: "/importar", path: "/importar", getParentRoute: () => rootRouteImport } as any);
const PreferenciasRoute = PreferenciasRouteImport.update({ id: "/preferencias", path: "/preferencias", getParentRoute: () => rootRouteImport } as any);
const RelatoriosRoute = RelatoriosRouteImport.update({ id: "/relatorios", path: "/relatorios", getParentRoute: () => rootRouteImport } as any);

export interface FileRoutesByFullPath {
  "/": typeof IndexRoute; "/analise": typeof AnaliseRoute; "/importar": typeof ImportarRoute;
  "/preferencias": typeof PreferenciasRoute; "/relatorios": typeof RelatoriosRoute;
}
export interface FileRoutesByTo extends FileRoutesByFullPath {}
export interface FileRoutesById {
  __root__: typeof rootRouteImport; "/": typeof IndexRoute; "/analise": typeof AnaliseRoute;
  "/importar": typeof ImportarRoute; "/preferencias": typeof PreferenciasRoute; "/relatorios": typeof RelatoriosRoute;
}
export interface FileRouteTypes {
  fileRoutesByFullPath: FileRoutesByFullPath;
  fullPaths: "/" | "/analise" | "/importar" | "/preferencias" | "/relatorios";
  fileRoutesByTo: FileRoutesByTo;
  to: "/" | "/analise" | "/importar" | "/preferencias" | "/relatorios";
  id: "__root__" | "/" | "/analise" | "/importar" | "/preferencias" | "/relatorios";
  fileRoutesById: FileRoutesById;
}
export interface RootRouteChildren {
  IndexRoute: typeof IndexRoute; AnaliseRoute: typeof AnaliseRoute; ImportarRoute: typeof ImportarRoute;
  PreferenciasRoute: typeof PreferenciasRoute; RelatoriosRoute: typeof RelatoriosRoute;
}
declare module "@tanstack/react-router" {
  interface FileRoutesByPath {
    "/": { id: "/"; path: "/"; fullPath: "/"; preLoaderRoute: typeof IndexRouteImport; parentRoute: typeof rootRouteImport };
    "/analise": { id: "/analise"; path: "/analise"; fullPath: "/analise"; preLoaderRoute: typeof AnaliseRouteImport; parentRoute: typeof rootRouteImport };
    "/importar": { id: "/importar"; path: "/importar"; fullPath: "/importar"; preLoaderRoute: typeof ImportarRouteImport; parentRoute: typeof rootRouteImport };
    "/preferencias": { id: "/preferencias"; path: "/preferencias"; fullPath: "/preferencias"; preLoaderRoute: typeof PreferenciasRouteImport; parentRoute: typeof rootRouteImport };
    "/relatorios": { id: "/relatorios"; path: "/relatorios"; fullPath: "/relatorios"; preLoaderRoute: typeof RelatoriosRouteImport; parentRoute: typeof rootRouteImport };
  }
}
const rootRouteChildren: RootRouteChildren = { IndexRoute, AnaliseRoute, ImportarRoute, PreferenciasRoute, RelatoriosRoute };
export const routeTree = rootRouteImport._addFileChildren(rootRouteChildren)._addFileTypes<FileRouteTypes>();
