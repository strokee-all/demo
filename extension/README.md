# InvoiceShield Gmail Extension (Prototype)

Inspect opened Gmail messages directly inside the page with **no Gmail login or OAuth**.

## Load in Chrome / Edge (Developer Mode)

1. Download and unzip `invoiceshield-extension.zip` (or use the `extension/` folder directly).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the `invoiceshield-extension` folder containing `manifest.json`.
5. Open or reload `https://mail.google.com/`.

## How it works

- When you open an email in Gmail, InvoiceShield runs **instant local checks** first and highlights suspected phrases directly inside the message body.
- Click **Run AI Deep Scan** on the inline banner (or enable **Auto-run AI on flagged mail** in the extension popup) to send only that email's text to your InvoiceShield server (`/api/analyze`) and sync the report straight to your dashboard.
- Raw SPF/DKIM/DMARC headers are not exposed inside Gmail's webpage view and are honestly marked as unverified.
