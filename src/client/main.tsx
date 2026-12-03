import { createRoot } from "react-dom/client";

import { root } from "./bridge";
import { Scene } from "./scene";
import { useSurface } from "./use-surface";

import "./style.css";

const App = () => {
  const surface = useSurface();
  if (!surface.state) return <p role="status">Загрузка Anime Pets…</p>;
  return (
    <main>
      <Scene active={surface.active} state={surface.state} />
    </main>
  );
};
createRoot(root).render(<App />);
