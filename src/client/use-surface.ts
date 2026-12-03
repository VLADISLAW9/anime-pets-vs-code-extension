import { useEvent } from "@siberiacancode/reactuse";
import { useEffect, useRef, useState } from "react";

import type { HostMessage, State } from "../shared/protocol";

import { readMessage, send } from "./bridge";

export function useSurface() {
  const [state, setState] = useState<State>();
  const [active, setActive] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(!document.hidden);
  const revisionRef = useRef(-1);
  const onMessage = useEvent((message: HostMessage) => {
    if (message.type === "state" && message.revision >= revisionRef.current) {
      revisionRef.current = message.revision;
      setState(message.state);
    }
    if (message.type === "runtime") {
      setActive(message.active);
    }
  });
  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => {
      const result = readMessage(event.data);
      if (result.success) onMessage(result.data);
    };
    const visibility = () => setDocumentVisible(!document.hidden);
    window.addEventListener("message", listener);
    document.addEventListener("visibilitychange", visibility);
    send({ type: "ready" });
    return () => {
      window.removeEventListener("message", listener);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [onMessage]);
  return {
    state,
    active: active && documentVisible,
  };
}
