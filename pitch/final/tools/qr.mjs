// Generates the close slide's QR as an SVG (no network at runtime). node pitch/v1/tools/qr.mjs
import QR from 'qrcode'
import { writeFileSync } from 'node:fs'
const url = 'https://care-label.54-251-104-130.sslip.io'
const svg = await QR.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2B2620', light: '#FFFDF7' } })
writeFileSync(new URL('../src/assets/qr.svg', import.meta.url), svg)
console.log('qr.svg written for', url)
