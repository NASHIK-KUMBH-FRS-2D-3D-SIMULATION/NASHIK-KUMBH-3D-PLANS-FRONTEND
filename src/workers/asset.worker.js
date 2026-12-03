/**
 * Background Web Worker for fetching/decoding binary GLB/asset buffers off the main UI thread.
 */
self.addEventListener('message', async (event) => {
  const { id, url } = event.data || {};
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
    const buffer = await res.arrayBuffer();
    self.postMessage({ id, ok: true, buffer }, [buffer]);
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
