import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createZipBuffer, type ZipEntry } from '@/lib/zip';

const EXTENSION_DIR = path.resolve(process.cwd(), 'extension');

function collectExtensionFiles(dir: string, prefix = 'invoiceshield-extension'): ZipEntry[] {
  const entries: ZipEntry[] = [];
  if (!fs.existsSync(dir)) return entries;

  const items = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of items) {
    const resolved = path.resolve(dir, item.name);
    // Strict confinement check inside extension directory
    if (!resolved.startsWith(EXTENSION_DIR + path.sep)) continue;

    if (item.isDirectory()) {
      entries.push(...collectExtensionFiles(resolved, `${prefix}/${item.name}`));
    } else if (item.isFile()) {
      const content = fs.readFileSync(resolved);
      entries.push({
        name: `${prefix}/${item.name}`,
        content: new Uint8Array(content),
      });
    }
  }
  return entries;
}

export async function GET() {
  const files = collectExtensionFiles(EXTENSION_DIR);
  if (files.length === 0) {
    return NextResponse.json({ error: 'Extension bundle not found.' }, { status: 404 });
  }

  const zipBuffer = createZipBuffer(files);
  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="invoiceshield-extension.zip"',
      'Cache-Control': 'no-store',
    },
  });
}
