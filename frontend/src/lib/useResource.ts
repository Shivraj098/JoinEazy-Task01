import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "./api";

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Try again.";

interface State<T> {
  path: string | null;
  data: T | null;
  error: string | null;
}

/** Loads a GET endpoint. `reload` refreshes in place without blanking the screen. */
export function useResource<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    api
      .get<T>(path)
      .then((data) => {
        if (active) setState({ path, data, error: null });
      })
      .catch((error: unknown) => {
        if (active) setState({ path, data: null, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  // A response for a previous path is never shown under the current one.
  const current = state.path === path;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: path !== null && !current,
    reload,
  };
}
