import { useEvent } from "@siberiacancode/reactuse";
import { useEffect, useRef, useState } from "react";

import type { ControlTab, HostMessage, State } from "../shared/protocol";

import { readMessage, send } from "./bridge";

export function useSurface() {
  const [state, setState] = useState<State>();
  const [tab, setTab] = useState<ControlTab | null>(null);
  const toggleTab = useEvent((next: ControlTab) =>
    setTab((current) => (current === next ? null : next)),
  );
  const [active, setActive] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(!document.hidden);
  const [error, setError] = useState("");
  const revisionRef = useRef(-1);
  const onMessage = useEvent((message: HostMessage) => {
    if (message.type === "state" && message.revision >= revisionRef.current) {
      revisionRef.current = message.revision;
      setState(message.state);
    }
    if (message.type === "runtime") {
      setActive(message.active);
    }
    if (message.type === "controls") toggleTab(message.tab);
    if (message.type === "error") setError(message.message);
  });
  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => {
      const result = readMessage(event.data);
      if (result.success) onMessage(result.data);
    };
    const visibility = () => setDocumentVisible(!document.hidden);
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTab(null);
    };
    window.addEventListener("message", listener);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("keydown", keydown);
    send({ type: "ready" });
    return () => {
      window.removeEventListener("message", listener);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("keydown", keydown);
    };
  }, [onMessage]);
  return {
    state,
    tab,
    toggleTab,
    active: active && documentVisible,
    error,
    dismissError: () => setError(""),
  };
}
