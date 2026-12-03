import * as FRAGS from '@thatopen/fragments';

const importer = new FRAGS.IfcImporter();
importer.wasm = { path: '/wasm/', absolute: true };

self.addEventListener('message', async (event) => {
  const { id, bytes } = event.data || {};
  try {
    const fragBytes = await importer.process({
      bytes: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
    });
    self.postMessage({ id, ok: true, fragBytes }, [fragBytes.buffer]);
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
