import { createRoot } from "react-dom/client";

import type { Settings } from "../shared/protocol";

import { catalog } from "../shared/catalog";
import { assetUrl, isStandalone, root, send } from "./bridge";
import { Scene } from "./scene";
import { useSurface } from "./use-surface";

import "./style.css";

const App = () => {
  const surface = useSurface();
  const { tab, toggleTab } = surface;
  const state = surface.state;
  const patch = (value: Partial<Settings>) =>
    send({ type: "settings", patch: value });
  if (!state) return <p role="status">Загрузка Anime Pets…</p>;
  return (
    <main>
      {isStandalone ? (
        <nav aria-label="Управление сценой" className="preview-toolbar">
          {(
            [
              ["characters", "Персонажи", "M12 5v14M5 12h14"],
              [
                "backgrounds",
                "Окружение",
                "M3 3h18v18H3zM3 16l5-5 5 5 3-3 5 5M16 7h1",
              ],
            ] as const
          ).map(([id, label, path]) => (
            <button
              key={id}
              aria-controls="controls"
              aria-expanded={tab === id}
              aria-label={label}
              title={label}
              onClick={() => toggleTab(id)}
            >
              <svg
                aria-hidden="true"
                fill="none"
                height="16"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                width="16"
              >
                <path d={path} />
              </svg>
            </button>
          ))}
        </nav>
      ) : null}
      {surface.error ? (
        <div className="error" role="alert">
          {surface.error}
          <button onClick={surface.dismissError}>Закрыть</button>
        </div>
      ) : null}
      <Scene active={surface.active} state={state} />
      <div className="controls" hidden={tab === null} id="controls">
        {tab === "characters" ? (
          <>
            <div className="catalog">
              {catalog.characters.map((character) => (
                <article key={character.id} className="card">
                  <img
                    alt={character.name}
                    className="preview"
                    src={assetUrl(character.preview)}
                  />
                  <strong>{character.name}</strong>
                  <button
                    disabled={state.pets.length >= 20}
                    onClick={() =>
                      send({
                        type: "add",
                        pet: {
                          id: crypto.randomUUID(),
                          species: character.id,
                          name: character.name,
                          x: 0.15 + Math.random() * 0.7,
                        },
                      })
                    }
                  >
                    Добавить
                  </button>
                </article>
              ))}
            </div>
            <h2>На сцене</h2>
            {state.pets.length === 0 ? (
              <p className="muted">Пока никого. Выберите персонажа выше.</p>
            ) : (
              <ul className="roster">
                {state.pets.map((pet) => (
                  <li key={pet.id}>
                    <input
                      key={`${pet.id}-${pet.name}`}
                      aria-label={`Имя ${pet.name}`}
                      defaultValue={pet.name}
                      maxLength={32}
                      onBlur={(event) => {
                        const name = event.target.value.trim();
                        if (name && name !== pet.name)
                          send({ type: "rename", id: pet.id, name });
                        else event.target.value = pet.name;
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") event.currentTarget.blur();
                        if (event.key === "Escape") {
                          event.currentTarget.value = pet.name;
                          event.currentTarget.blur();
                        }
                      }}
                    />
                    <button
                      aria-label={`Удалить ${pet.name}`}
                      onClick={() => send({ type: "remove", id: pet.id })}
                    >
                      Удалить
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
        {tab === "backgrounds" ? (
          <div className="catalog backgrounds">
            <button
              aria-pressed={state.settings.background === "none"}
              className="card"
              onClick={() => patch({ background: "none" })}
            >
              <span className="no-background">∅</span>Без фона
            </button>
            {catalog.backgrounds.map((background) => (
              <button
                key={background.id}
                aria-pressed={state.settings.background === background.id}
                className="card"
                onClick={() => patch({ background: background.id })}
              >
                <img alt="" src={assetUrl(background.image)} />
                {background.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </main>
  );
};
createRoot(root).render(<App />);
