import { useState } from "react";
import { createRoot } from "react-dom/client";

import type { Settings } from "../shared/protocol";

import { catalog } from "../shared/catalog";
import { assetUrl, isStandalone, root, send } from "./bridge";
import { Scene } from "./scene";
import { useSurface } from "./use-surface";

import "./style.css";

const App = () => {
  const surface = useSurface();
  const [tab, setTab] = useState<
    "backgrounds" | "characters" | "settings" | null
  >(null);
  const state = surface.state;
  const patch = (value: Partial<Settings>) =>
    send({ type: "settings", patch: value });
  if (!state) return <p role="status">Загрузка Anime Pets…</p>;
  return (
    <main>
      <header className="toolbar">
        <span className="brand">
          Anime Pets <small>{state.pets.length}/20</small>
        </span>
        <nav aria-label="Управление сценой">
          {(
            [
              ["characters", "Персонажи"],
              ["backgrounds", "Окружение"],
              ["settings", "Настройки"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              aria-controls="controls"
              aria-expanded={tab === id}
              onClick={() => setTab(tab === id ? null : id)}
            >
              {label}
            </button>
          ))}
          {!isStandalone ? (
            <button
              aria-label="Открыть отдельную сцену"
              title="Открыть отдельную сцену"
              onClick={() => send({ type: "openPanel" })}
            >
              ↗
            </button>
          ) : null}
        </nav>
      </header>
      {surface.error ? (
        <div className="error" role="alert">
          {surface.error}
          <button onClick={surface.dismissError}>Закрыть</button>
        </div>
      ) : null}
      <Scene
        active={surface.active}
        idle={surface.idle}
        reaction={surface.reaction}
        state={state}
      />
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
        {tab === "settings" ? (
          <form
            className="settings"
            onSubmit={(event) => event.preventDefault()}
          >
            <label>
              Размер персонажей <output>{state.settings.size} px</output>
              <input
                aria-label="Размер персонажей"
                max="192"
                min="32"
                step="8"
                type="range"
                value={state.settings.size}
                onChange={(event) =>
                  patch({ size: Number(event.target.value) })
                }
              />
            </label>
            <label>
              Скорость <output>{state.settings.speed}×</output>
              <input
                aria-label="Скорость"
                max="3"
                min="0.25"
                step="0.25"
                type="range"
                value={state.settings.speed}
                onChange={(event) =>
                  patch({ speed: Number(event.target.value) })
                }
              />
            </label>
            <label className="checkbox">
              <input
                checked={state.settings.dialogues}
                type="checkbox"
                onChange={(event) => patch({ dialogues: event.target.checked })}
              />
              Реплики персонажей
            </label>
            <label className="checkbox">
              <input
                checked={state.settings.reactions}
                type="checkbox"
                onChange={(event) => patch({ reactions: event.target.checked })}
              />
              Реакции на события редактора
            </label>
            <label>
              Сон после бездействия
              <select
                value={state.settings.idleSeconds}
                onChange={(event) =>
                  patch({ idleSeconds: Number(event.target.value) })
                }
              >
                {[30, 60, 120, 300, 600, 900].map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {seconds < 60
                      ? `${seconds} секунд`
                      : `${seconds / 60} мин.`}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted">
              Нажмите на персонажа или перетащите его. Реплики при сохранении и
              изменении ошибок появляются с интервалом не менее 15 секунд для
              каждого события.
            </p>
          </form>
        ) : null}
      </div>
    </main>
  );
};
createRoot(root).render(<App />);
