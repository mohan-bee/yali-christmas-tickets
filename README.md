# Yali Christmas tickets

Open **Scanner** and upload a registration CSV each time the page opens. Include an 8-digit Registration No. and Email or Username. Repeated registration numbers are blocked.

1. Tap **Start camera** and allow camera access. Center the QR code. For older tickets, move close enough for the original barcode to fill most of the frame, keeping both ends visible.
2. Admit on a green **ADMIT** message. A red **STOP** means a mismatch or a repeat check-in. Toggling Sound back on plays a test chime.
3. **Scan photo** accepts a ticket image. **Manual entry** accepts a USB scanner or the complete printed barcode value in the form `12600001|guest@example.com`. All three paths use the same CSV check.

**Guests** includes search, manual check-in and undo, CSV exports, ticket previews, ZIP download and printing. **Tickets** creates a single ticket with both QR and Code 128 carrying the same value.

## Event setup

Use one browser tab on one device. Check-ins are stored locally and matched by full barcode when the same CSV is reloaded. Keep the device with gate staff since anyone operating the page can replace the list. Export check-ins before clearing or replacing the list. Guest data and images are processed in the browser.

## Development

Serve the repository root on localhost or HTTPS. The scanner uses the bundled zxing-wasm 2.2.1 reader (MIT, ZXing-C++ under Apache 2.0). Ticket generation uses JsBarcode and qrcode-generator 1.4.4 (MIT). The original ticket in samples exercises legacy scanning.
