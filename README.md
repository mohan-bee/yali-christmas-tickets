# Yali Christmas Ticket Studio

Browser-only ticket generator, bulk CSV processor, and live barcode scanner for the **Yali Christmas Party** (24 Dec · 5:30 PM · Hops, Fitness Edge, Lawgate).

## Features
- **Custom Ticket & Barcode Generator**: Enter an **8-digit Registration No.** and **Email** to generate a print-grade `3300 × 1260 px` candy-cane Christmas ticket with a seamless vertical Code-128 barcode (`<8-digit>|<email>`).
- **Bulk CSV Upload**: Drag and drop your Google Forms `Christmas Registration.csv` (supports quoted multiline headers, whitespace trimming, Veg/Non-Veg & Wine tracking, phone/duplicate warnings, **Download All ZIP**, and **Print Sheet**). All CSV parsing runs **100% locally in your browser** — no attendee data is uploaded or stored on any server.
- **Live Barcode Scanner & Check-In**: Works with phone/laptop cameras (`html5-qrcode`, HTTPS required), USB barcode guns, or manual entry of the complete barcode with duplicate check-in prevention and check-in CSV export.

## At the gate
1. Open Scanner and upload the registration CSV each time the page opens. Include Registration No. (8 digits) and Email or Username. Repeated registration numbers are blocked.
2. Tap Test chime to check volume. Start Camera or focus the USB input and scan a complete ticket.
3. Admit only on a green ADMIT banner. A red STOP banner means the barcode did not match or the guest already checked in. Staff can undo a mistaken check-in in Bulk CSV.

Use one browser tab on one device for duplicate prevention. Check-ins are saved locally and matched by full barcode when the same CSV is reloaded. Keep the device with gate staff, since anyone operating the page can replace its guest list.

## Privacy
No real attendee data or registration CSV is committed to this repository.
