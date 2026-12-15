export type TransferMediaChunk = {
  id: string;
  meetingId: string;
  audioId: string;
  kind: 'audio';
  mime: string;
  chunkIndex: number;
  totalChunks: number;
  chunk: string;
};

/** 18k leaves headroom under Excel's 32,767-character cell limit after JSON quoting. */
export const TRANSFER_MEDIA_CHUNK_SIZE = 18_000;
const MAX_TRANSFER_MEDIA_CHUNKS = 2048;
const AUDIO_MIME_PATTERN = /^audio\/[a-z0-9.+-]+$/i;

function validBase64Body(value: string): boolean {
  return !!value && /^[A-Za-z0-9+/]*={0,2}$/.test(value) && value.length % 4 !== 1 && (!value.includes('=') || value.length % 4 === 0);
}

export function splitAudioDataUri(
  id: string,
  meetingId: string,
  audioId: string,
  dataUri: string,
  chunkSize = TRANSFER_MEDIA_CHUNK_SIZE,
): TransferMediaChunk[] {
  const comma = dataUri.indexOf(',');
  if (!dataUri.startsWith('data:') || comma < 0) return [];
  const header = dataUri.slice(5, comma);
  if (!/;base64/i.test(header)) return [];
  const mime = header.split(';')[0]?.trim() || 'audio/mp4';
  if (!AUDIO_MIME_PATTERN.test(mime)) return [];
  const body = dataUri.slice(comma + 1).replace(/\s/g, '');
  if (!validBase64Body(body)) return [];
  const size = Math.max(1024, Math.min(TRANSFER_MEDIA_CHUNK_SIZE, Math.floor(chunkSize)));
  const totalChunks = Math.max(1, Math.ceil(body.length / size));
  const chunks: TransferMediaChunk[] = [];
  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    chunks.push({ id, meetingId, audioId, kind: 'audio', mime, chunkIndex, totalChunks, chunk: body.slice(chunkIndex * size, (chunkIndex + 1) * size) });
  }
  return chunks;
}

export function joinAudioDataUri(chunks: unknown[]): { id: string; meetingId: string; audioId: string; dataUri: string } | null {
  if (!Array.isArray(chunks) || !chunks.length) return null;
  const first: any = chunks[0];
  const total = Number(first?.totalChunks);
  if (!first || first.kind !== 'audio' || !first.id || !AUDIO_MIME_PATTERN.test(String(first.mime || '')) || !Number.isInteger(total) || total < 1 || total > MAX_TRANSFER_MEDIA_CHUNKS) return null;
  const ordered = new Array(total);
  for (const raw of chunks as any[]) {
    if (!raw || raw.id !== first.id || raw.kind !== 'audio' || Number(raw.totalChunks) !== total || raw.mime !== first.mime || raw.meetingId !== first.meetingId || raw.audioId !== first.audioId) return null;
    const index = Number(raw.chunkIndex);
    if (!Number.isInteger(index) || index < 0 || index >= total || ordered[index] !== undefined || typeof raw.chunk !== 'string' || raw.chunk.length > 32767) return null;
    ordered[index] = raw.chunk;
  }
  if (ordered.filter((part) => part !== undefined).length !== total) return null;
  const body = ordered.join('');
  if (!validBase64Body(body)) return null;
  return {
    id: String(first.id),
    meetingId: String(first.meetingId || ''),
    audioId: String(first.audioId || ''),
    dataUri: `data:${String(first.mime || 'audio/mp4')};base64,${body}`,
  };
}
