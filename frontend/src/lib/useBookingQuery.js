import { useEffect, useState } from 'react';

export default function useBookingQuery(query, fetchData) {
  const [state, setState] = useState({ data: null, error: null, loading: Boolean(query) });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    setState({ data: null, error: null, loading: true });
    fetchData(query, controller.signal).then(
      data => {
        if (!controller.signal.aborted) setState({ data, error: null, loading: false });
      },
      error => {
        if (!controller.signal.aborted) setState({ data: null, error, loading: false });
      },
    );
    return () => controller.abort();
  }, [query, fetchData, revision]);

  return { ...state, retry: () => setRevision(value => value + 1) };
}
