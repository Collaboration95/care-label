// Generates the close slide's QR (no network): node tools/qr.mjs
import { createRequire } from 'module'
import { writeFileSync } from 'fs'
const require = createRequire(import.meta.url)
const QR = require('./node_modules/qrcode')
const url = 'https://care-label.54-251-104-130.sslip.io'
const svg = await QR.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#14233A', light: '#0000' } })
writeFileSync(new URL('../src/assets/qr.svg', import.meta.url), svg)
console.log('qr.svg written')
