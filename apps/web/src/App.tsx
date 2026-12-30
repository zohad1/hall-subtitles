import { useEffect } from 'react';
import { HelperPage } from './features/helper/HelperPage.tsx';
import { Home } from './features/home/Home.tsx';
import { ReaderPage } from './features/reader/ReaderPage.tsx';
import { StagePage } from './features/stage/StagePage.tsx';
import { WallPage } from './features/wall/WallPage.tsx';
import { codeFrom, useRoute } from './lib/route.ts';

export function App() {
  const [page = '', ...rest] = useRoute();
  const code = codeFrom(rest[0] ?? '');
  useEffect(() => {
    // In new browsers this returns a promise, and React must not get it.
    void scrollTo(0, 0);
  }, [page]);
  if (page === 'stage') return <StagePage />;
  if (page === 'h' && code) return <ReaderPage key={code} code={code} />;
  if (page === 'wall' && code) return <WallPage key={code} code={code} />;
  if (page === 'help' && rest.length === 5) return <HelperPage key={rest[2]} parts={rest} />;
  return <Home isWrongCode={['h', 'wall', 'help'].includes(page)} />;
}
