export interface ExportColumn<T> {
  key: string
  header: string
  value: (row: T) => string | number | boolean | null | undefined
}

export interface ExportProvenance {
  scope: string
  period: string
  denominator: number | null
  coverage: number | null
  provisional: boolean
  generatedAt: string
  versions: string[]
}

function csvCell(value: string | number | boolean | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function toCsv<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  provenance: ExportProvenance
): string {
  const metadata = [
    ["scope", provenance.scope],
    ["period", provenance.period],
    ["denominator", provenance.denominator],
    ["coverage", provenance.coverage],
    ["provisional", provenance.provisional],
    ["generatedAt", provenance.generatedAt],
    ["versions", provenance.versions.join(", ")],
  ]
  const lines = metadata.map((row) => row.map(csvCell).join(","))
  lines.push(columns.map((column) => csvCell(column.header)).join(","))
  lines.push(...rows.map((row) => columns.map((column) => csvCell(column.value(row))).join(",")))
  return `${lines.join("\r\n")}\r\n`
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function toXlsx<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  provenance: ExportProvenance
): Uint8Array {
  const metadata = [
    ["scope", provenance.scope],
    ["period", provenance.period],
    ["denominator", provenance.denominator],
    ["coverage", provenance.coverage],
    ["provisional", provenance.provisional],
    ["generatedAt", provenance.generatedAt],
    ["versions", provenance.versions.join(", ")],
  ]
  const values = [
    ...metadata,
    columns.map((column) => column.header),
    ...rows.map((row) => columns.map((column) => column.value(row) ?? "")),
  ]
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${values
    .map(
      (row, rowIndex) =>
        `<row r="${rowIndex + 1}">${row
          .map(
            (value, columnIndex) =>
              `<c r="${columnName(columnIndex + 1)}${rowIndex + 1}" t="inlineStr"><is><t>${xmlEscape(String(value))}</t></is></c>`
          )
          .join("")}</row>`
    )
    .join("")}</sheetData></worksheet>`
  return zipStored([
    ["[Content_Types].xml", contentTypesXml],
    ["_rels/.rels", rootRelationshipsXml],
    ["xl/workbook.xml", workbookXml],
    ["xl/_rels/workbook.xml.rels", workbookRelationshipsXml],
    ["xl/worksheets/sheet1.xml", sheet],
  ])
}

export function downloadXlsx(filename: string, content: Uint8Array): void {
  const blob = new Blob([content as unknown as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function printExport(title: string, content: string): void {
  const printWindow = window.open("", "_blank", "noopener,noreferrer")
  if (printWindow === null) return
  printWindow.document.write(
    `<title>${title.replaceAll("<", "&lt;")}</title><pre>${content
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")}</pre>`
  )
  printWindow.document.close()
  printWindow.print()
}

const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`

const rootRelationshipsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`

const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>`

const workbookRelationshipsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;")
}

function columnName(column: number): string {
  let result = ""
  let value = column
  while (value > 0) {
    const remainder = (value - 1) % 26
    result = String.fromCharCode(65 + remainder) + result
    value = Math.floor((value - 1) / 26)
  }
  return result
}

function zipStored(files: [string, string][]): Uint8Array {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const [name, content] of files) {
    const nameBytes = encoder.encode(name)
    const contentBytes = encoder.encode(content)
    const checksum = crc32(contentBytes)
    const local = new Uint8Array(30 + nameBytes.length + contentBytes.length)
    write32(local, 0, 0x04034b50)
    write16(local, 4, 20)
    write16(local, 8, 0)
    write16(local, 10, 0)
    write32(local, 14, checksum)
    write32(local, 18, contentBytes.length)
    write32(local, 22, contentBytes.length)
    write16(local, 26, nameBytes.length)
    local.set(nameBytes, 30)
    local.set(contentBytes, 30 + nameBytes.length)
    localParts.push(local)

    const central = new Uint8Array(46 + nameBytes.length)
    write32(central, 0, 0x02014b50)
    write16(central, 4, 20)
    write16(central, 6, 20)
    write16(central, 8, 0)
    write16(central, 10, 0)
    write32(central, 16, checksum)
    write32(central, 20, contentBytes.length)
    write32(central, 24, contentBytes.length)
    write16(central, 28, nameBytes.length)
    write32(central, 42, offset)
    central.set(nameBytes, 46)
    centralParts.push(central)
    offset += local.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  write32(end, 0, 0x06054b50)
  write16(end, 8, files.length)
  write16(end, 10, files.length)
  write32(end, 12, centralSize)
  write32(end, 16, offset)
  return joinBytes([...localParts, ...centralParts, end])
}

function crc32(bytes: Uint8Array): number {
  let checksum = 0xffffffff
  for (const byte of bytes) {
    checksum ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      checksum = (checksum >>> 1) ^ (checksum & 1 ? 0xedb88320 : 0)
    }
  }
  return (checksum ^ 0xffffffff) >>> 0
}

function write16(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
}

function write32(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
  target[offset + 2] = (value >>> 16) & 0xff
  target[offset + 3] = (value >>> 24) & 0xff
}

function joinBytes(parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}
