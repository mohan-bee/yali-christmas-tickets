// Keep camera pixels at sensor resolution, independent of the preview size.
const TicketReader = (() => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const wasm = new URL("vendor/zxing_reader.wasm", document.baseURI).href;
  let ready;
  function prepare() {
    return ready ??= ZXingWASM.prepareZXingModule({
      overrides: { locateFile: () => wasm },
      fireImmediately: true
    }).catch(error => {
      ready = null;
      throw error;
    });
  }

  async function read(source, x, y, w, h, scale, options, brightness = 0) {
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.drawImage(source, x, y, w, h, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    if (brightness) {
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        data[i] += brightness;
        data[i+1] += brightness;
        data[i+2] += brightness;
      }
    }
    const hits = await ZXingWASM.readBarcodes(pixels, {
      formats: ["Code128", "QRCode"], tryRotate: true, tryInvert: false,
      maxNumberOfSymbols: 1, ...options
    });
    return hits[0]?.text;
  }

  async function decode(source, frame = 0, photo = false) {
    await prepare();
    const w = source.videoWidth || source.naturalWidth || source.width;
    const h = source.videoHeight || source.naturalHeight || source.height;
    if (!w || !h) return;
    // Small full-frame pass for QR and off-center codes.
    const quick = await read(source, 0, 0, w, h, Math.min(1, 1000 / Math.max(w,h)), {tryHarder:false});
    if (quick) return quick;
    if (photo || frame % 8 === 7) {
      const full = await read(source, 0, 0, w, h, Math.min(1, 4000 / Math.max(w,h)), {});
      if (full) return full;
    }
    // The original ticket squeezes hundreds of Code 128 modules into a short
    // strip. Interpolate across the bars before binarizing, in both directions.
    // Cycle exposure on successive frames instead of doing every pass at once.
    const exposure = [0, -20, 0, 20];
    const offsets = photo ? [0.5, 787/1100, 1-787/1100, 0.35, 0.65] : [0.5];
    for (const offset of offsets) {
      for (const vertical of [h >= w, h < w]) {
        const long = vertical ? h : w;
        const thin = Math.min(48, Math.round((vertical ? w : h) / 10));
        if (!thin) continue;
        const x = vertical ? Math.round(w*offset - thin/2) : 0;
        const y = vertical ? 0 : Math.round(h*offset - thin/2);
        const hit = await read(source, x, y, vertical ? thin : w, vertical ? h : thin,
          Math.min(3, 4800/long), {
            formats:["Code128"], tryDownscale:false,
            binarizer: frame % exposure.length === 2 ? "LocalAverage" : "FixedThreshold"
          }, exposure[frame % exposure.length]);
        if (hit) return hit;
        if (photo) {
          const retry = await read(source, x, y, vertical ? thin : w, vertical ? h : thin,
            Math.min(3, 4800/long), {formats:["Code128"], binarizer:"FixedThreshold"}, -20);
          if (retry) return retry;
        }
      }
    }
  }
  return {prepare, decode};
})();
