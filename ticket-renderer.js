/**
 * Yali Christmas Party — High-Resolution Ticket Canvas Renderer
 * Shared by the standalone web app AND headless sample ticket export.
 * Renders printable invitations with a personalized guest stub.
 */
(function (global) {
  const TICKET_W = 1100;
  const TICKET_H = 420;
  const SCALE = 3; // Output: 3300 x 1260 px ultra-sharp print-grade PNG

  const EVENT_DEFAULTS = {
    host: "YALI",
    title: "CHRISTMAS PARTY",
    scriptTitle: "Merry Christmas!",
    subtitle: "PLEASE JOIN US FOR OUR",
    dateLine: "24TH DECEMBER  ·  THURSDAY  ·  5:30 PM",
    venueLine: "Hops, Fitness Edge, Lawgate (Outside LPU)",
    perksLine: "FOOD  |  DJ PARTY  |  NO ENTRY FEE",
    noteLabel: "Special Note:",
    noteText: "Enjoy the night!"
  };

  function normalizeStay(raw) {
    const s = String(raw || "").trim();
    if (/day\s*sch/i.test(s) || /dayschlo/i.test(s)) return "Day Scholar";
    if (/host/i.test(s)) return "Hostler";
    return s || "—";
  }

  function normalizeFood(raw) {
    const s = String(raw || "").trim();
    if (/^veg$/i.test(s) || /\bpure veg\b/i.test(s)) return "Veg";
    if (/non[\s-]*veg/i.test(s)) return "Non Veg";
    return s || "Non Veg";
  }

  function normalizeWine(raw) {
    const s = String(raw || "").trim();
    return /^y/i.test(s) ? "Yes" : "No";
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(new Error("Failed to load image: " + src));
      img.src = src;
    });
  }

  let _cachedAssets = null;
  async function loadAssets(basePath = "assets/") {
    if (_cachedAssets) return _cachedAssets;
    const [tree, logo] = await Promise.all([
      loadImage(basePath + "ticket_tree.png"),
      loadImage(basePath + "yali-logo-forest.png")
    ]);
    _cachedAssets = { tree, logo };
    return _cachedAssets;
  }

  function drawPinIcon(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 24;
    ctx.scale(s, s);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(12, 9.2, 6.6, Math.PI * 0.92, Math.PI * 2.08, false);
    ctx.lineTo(12, 22.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FBF6F1";
    ctx.beginPath();
    ctx.arc(12, 9.2, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPill(ctx, text, x, y, opts) {
    const {
      bg = "#FCEAEA",
      border = "#B82A22",
      color = "#8E1A14",
      font = "800 10.5px Montserrat, sans-serif",
      padX = 8,
      height = 19
    } = opts || {};
    ctx.save();
    ctx.font = font;
    const tw = ctx.measureText(text).width;
    const pw = Math.ceil(tw + padX * 2);
    roundRectPath(ctx, x, y, pw, height, height / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(text, x + pw / 2, y + height / 2 + 0.5);
    ctx.restore();
    return pw;
  }

  function fitText(ctx, text, maxW, fontFamily, weight, maxSize, minSize) {
    let size = maxSize;
    while (size >= minSize) {
      ctx.font = `${weight} ${size}px ${fontFamily}`;
      if (ctx.measureText(text).width <= maxW) return size;
      size -= 0.5;
    }
    return minSize;
  }

  async function renderTicket(canvas, attendee, options = {}) {
    const assets = options.assets || (await loadAssets(options.basePath || "assets/"));
    const ev = Object.assign({}, EVENT_DEFAULTS, options.event || {});
    const scale = options.scale || SCALE;

    canvas.width = TICKET_W * scale;
    canvas.height = TICKET_H * scale;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const name = String(attendee.name || "GUEST NAME").trim() || "GUEST NAME";
    const regNo = String(attendee.regNo || "00000000").trim();
    const email = String(attendee.email || "guest@example.com").trim().toLowerCase();
    const food = normalizeFood(attendee.food);
    const wine = normalizeWine(attendee.wine);
    const year = String(attendee.year || "").trim();
    const stay = normalizeStay(attendee.stay);

    // 1. Crisp vertical red-and-white candy-cane striped border
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, TICKET_W, TICKET_H);
    const stripeW = 14;
    ctx.fillStyle = "#9B2019";
    for (let x = 0; x < TICKET_W + stripeW; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, TICKET_H);
    }

    // 2. Warm cream cardstock interior with thin dark-green rounded frame
    const padX = 24;
    const padY = 22;
    const innerX = padX;
    const innerY = padY;
    const innerW = TICKET_W - padX * 2;
    const innerH = TICKET_H - padY * 2;

    roundRectPath(ctx, innerX, innerY, innerW, innerH, 16);
    ctx.fillStyle = "#FBF6F1";
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#3A5848";
    ctx.stroke();

    // Very subtle inner hairline accent
    roundRectPath(ctx, innerX + 5, innerY + 5, innerW - 10, innerH - 10, 12);
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "rgba(58, 88, 72, 0.22)";
    ctx.stroke();

    // 3. Clip interior decorations cleanly inside cream card
    ctx.save();
    roundRectPath(ctx, innerX + 1.5, innerY + 1.5, innerW - 3, innerH - 3, 15);
    ctx.clip();

    // High-res evergreen pine tree with crimson satin bows (flush left, tip inside top frame)
    const treeH = 408;
    const treeW = (assets.tree.width / assets.tree.height) * treeH;
    ctx.drawImage(assets.tree, innerX - treeW * 0.24, innerY + innerH - treeH + 34, treeW, treeH);

    // Subtle soft decorative snowflakes in upper-right corner of main body
    ctx.save();
    ctx.strokeStyle = "rgba(155, 32, 25, 0.09)";
    ctx.lineWidth = 1.2;
    const drawMiniFlake = (cx, cy, r) => {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(-r * 0.25, -r * 0.65);
        ctx.lineTo(0, -r * 0.42);
        ctx.lineTo(r * 0.25, -r * 0.65);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawMiniFlake(696, 62, 13);
    drawMiniFlake(666, 92, 7.5);
    drawMiniFlake(1030, 355, 11);
    ctx.restore();

    ctx.restore();

    // 4. Center main content column (x: 245 .. 725, center ~ 485)
    const cx = 482;

    // Top host lockup: exact Yali logo + "YALI PRESENTS"
    const logoH = 44;
    const logoW = (assets.logo.width / assets.logo.height) * logoH;
    ctx.font = "700 10.5px Montserrat, sans-serif";
    const presentsText = "YALI PRESENTS";
    const ptW = ctx.measureText(presentsText).width + 24;
    const lockupW = logoW + 10 + ptW;
    const lockupX = cx - lockupW / 2;
    ctx.drawImage(assets.logo, lockupX, innerY + 18, logoW, logoH);

    // Small vertical separator + YALI PRESENTS
    ctx.strokeStyle = "rgba(58, 88, 72, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lockupX + logoW + 8, innerY + 28);
    ctx.lineTo(lockupX + logoW + 8, innerY + 54);
    ctx.stroke();

    ctx.fillStyle = "#2E473A";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "700 10.5px Montserrat, sans-serif";
    // Manual tracked text
    let tx = lockupX + logoW + 16;
    for (const ch of presentsText) {
      ctx.fillText(ch, tx, innerY + 41);
      tx += ctx.measureText(ch).width + 2.2;
    }

    // Hero script: "Merry Christmas!" matching reference ticket's delicate airy script
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#16201B";
    ctx.font = "400 70px 'Allura', cursive";
    ctx.translate(cx, 140);
    ctx.rotate(-0.02);
    ctx.fillText(ev.scriptTitle, 0, 0);
    ctx.restore();

    // Subtitle
    ctx.fillStyle = "#3A5848";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 10.5px Montserrat, sans-serif";
    drawTrackedCentered(ctx, ev.subtitle, cx, 188, 2.4);

    // Main Title: "CHRISTMAS PARTY"
    ctx.fillStyle = "#111614";
    ctx.font = "800 37px Montserrat, sans-serif";
    drawTrackedCentered(ctx, ev.title, cx, 222, 1.8);

    // Subtle crimson hairline with center diamond
    const ruleW = 290;
    ctx.strokeStyle = "rgba(155, 32, 25, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, 246);
    ctx.lineTo(cx - 10, 246);
    ctx.moveTo(cx + 10, 246);
    ctx.lineTo(cx + ruleW / 2, 246);
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, 246);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#9B2019";
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();

    // Single date + day + time
    ctx.fillStyle = "#9B2019";
    ctx.font = "800 13.5px Montserrat, sans-serif";
    drawTrackedCentered(ctx, ev.dateLine, cx, 267, 1.4);

    // Venue with vector pin icon
    ctx.font = "600 12.5px Montserrat, sans-serif";
    const vw = ctx.measureText(ev.venueLine).width;
    const pinSize = 14;
    const vxStart = cx - (vw + pinSize + 5) / 2;
    drawPinIcon(ctx, vxStart, 283, pinSize, "#9B2019");
    ctx.fillStyle = "#1F2622";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(ev.venueLine, vxStart + pinSize + 5, 291);

    // Perks strip: FOOD | DJ PARTY | NO ENTRY FEE
    ctx.fillStyle = "#3A5848";
    ctx.font = "700 11.5px Montserrat, sans-serif";
    drawTrackedCentered(ctx, ev.perksLine, cx, 319, 1.5);

    // Bottom cursive Special Note matching the reference ticket
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#9B2019";
    ctx.font = "400 28px 'Allura', cursive";
    ctx.fillText(`${ev.noteLabel}  ${ev.noteText}`, cx, 364);

    // 5. Perforated tear line between main ticket and guest stub
    const tearX = 740;
    ctx.save();
    ctx.strokeStyle = "#1F2421";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([4.5, 5.5]);
    ctx.beginPath();
    ctx.moveTo(tearX, innerY + 12);
    ctx.lineTo(tearX, innerY + innerH - 12);
    ctx.stroke();
    ctx.restore();

    // Ticket notches top & bottom along the tear line for crisp die-cut authenticity
    const drawNotch = (ny) => {
      ctx.save();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(tearX, ny, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3A5848";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tearX, ny, 9, ny < 100 ? 0 : Math.PI, ny < 100 ? Math.PI : Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };
    drawNotch(innerY);
    drawNotch(innerY + innerH);

    // Center the guest details between the perforation and the outer border.
    const sx = tearX + 30;
    const width = innerX + innerW - sx - 30;
    const label = (title, y, x = sx) => {
      ctx.fillStyle = "#9B2019";
      ctx.font = "400 26px Allura, cursive";
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(title, x, y);
    };
    const value = (text, y, size, weight = 800) => {
      const fontSize = fitText(ctx, text, width, "Montserrat, sans-serif", weight, size, 10);
      ctx.font = weight + " " + fontSize + "px Montserrat, sans-serif";
      ctx.fillStyle = "#152d24";
      ctx.fillText(text, sx, y, width);
    };
    label("Guest", 72);
    value(name.toUpperCase(), 101, 21);
    value(email, 122, 12, 600);
    label("Registration No.", 166);
    value(regNo, 192, 19);
    const meta = [year, stay].filter(Boolean).join("  ·  ");
    if (meta) {
      label("Pass info", 234);
      value(meta, 255, 14, 700);
    }
    ctx.fillStyle = "#c9cfbf";
    ctx.fillRect(sx, 280, width, 1);
    label("Food", 318);
    label("Wine", 318, sx + 153);
    drawPill(ctx, food.toUpperCase(), sx, 329, {
      bg: "#E6F4EC", border: "#1E7B48", color: "#145A34",
      font: "800 12px Montserrat, sans-serif", padX: 14, height: 25
    });
    drawPill(ctx, wine.toUpperCase(), sx + 153, 329, {
      bg: "#FDF2DC", border: "#B88424", color: "#7F560C",
      font: "800 12px Montserrat, sans-serif", padX: 14, height: 25
    });
    return { width: canvas.width, height: canvas.height };
  }

  function drawTrackedCentered(ctx, text, cx, y, tracking) {
    const chars = Array.from(text);
    let totalW = 0;
    for (const ch of chars) totalW += ctx.measureText(ch).width + tracking;
    totalW -= tracking;
    let x = cx - totalW / 2;
    ctx.textAlign = "left";
    for (const ch of chars) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + tracking;
    }
  }

  global.YaliTicket = {
    TICKET_W,
    TICKET_H,
    SCALE,
    loadAssets,
    renderTicket,
    normalizeFood,
    normalizeWine,
    normalizeStay
  };
})(window);
