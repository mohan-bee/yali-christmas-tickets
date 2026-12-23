# Yali Christmas Ticket Studio

Browser-only ticket generator, bulk CSV processor, and live barcode scanner for the **Yali Christmas Party** (24 Dec · 5:30 PM · Hops, Fitness Edge, Lawgate).

## Features
- **Custom Ticket & Barcode Generator**: Enter an **8-digit Registration No.** and **Email** to generate a print-grade `3300 × 1260 px` candy-cane Christmas ticket with a seamless vertical Code-128 barcode (`<8-digit>|<email>`).
- **Bulk CSV Upload**: Drag and drop your Google Forms `Christmas Registration.csv` (supports quoted multiline headers, whitespace trimming, Veg/Non-Veg & Wine tracking, phone/duplicate warnings, **Download All ZIP**, and **Print Sheet**). All CSV parsing runs **100% locally in your browser** — no attendee data is uploaded or stored on any server.
- **Live Barcode Scanner & Check-In**: Works with phone/laptop cameras (`html5-qrcode`, HTTPS required), USB barcode guns, or manual lookup with duplicate check-in prevention and check-in CSV export.

## Privacy
No real attendee data or registration CSV is committed to this repository.
