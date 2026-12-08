// Renders the close slide's QR (the live app) to src/assets/qr.svg. Run: node tools/qr.mjs
import QR from 'qrcode'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const url = 'https://care-label.54-251-104-130.sslip.io'
const svg = await QR.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2B2620', light: '#FFFFFF00' } })
writeFileSync(fileURLToPath(new URL('../src/assets/qr.svg', import.meta.url)), svg)
console.log('qr.svg for', url)
