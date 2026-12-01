import { render } from 'lit-html';
import { boot } from './store/data';
import { onChange, update } from './store/state';
import { appView } from './views/app';
import { setUi } from './words';

if (import.meta.env.DEV) {
  const { installDevPlayers, seedDevGames } = await import('./dev-tools');
  const { installDevPotok } = await import('./potok-dev');
  seedDevGames();
  installDevPotok();
  installDevPlayers();
}

// No top-level await below this point: the build wrapper (vite.config.ts) runs
// this code inside a plain function.

const root = document.querySelector<HTMLElement>('#multiplejer')!;

setUi(document.documentElement.lang);
onChange(() => render(appView(), root));
render(appView(), root);
void boot();

// The clock moves on: tables grow old and claims become possible.
setInterval(() => update((s) => (s.now = Date.now())), 60_000);
