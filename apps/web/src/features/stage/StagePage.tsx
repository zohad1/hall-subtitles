import { useEffect, useState } from 'react';
import { forgetTalk, Stage, savedTalk, type Talk } from '../../lib/stage.ts';
import { Console } from './Console.tsx';
import { Setup } from './Setup.tsx';

export function StagePage() {
  const [stage, setStage] = useState<Stage>();
  const [old, setOld] = useState(savedTalk);
  useEffect(() => {
    stage?.begin();
    return () => stage?.close();
  }, [stage]);
  const open = async (talk?: Talk) => setStage(await Stage.open(talk));
  if (stage) return <Console stage={stage} />;
  return (
    <Setup
      old={old}
      onStart={open}
      onGoOn={() => open()}
      onForget={() => {
        forgetTalk();
        setOld(undefined);
      }}
    />
  );
}
