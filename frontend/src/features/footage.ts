// Helpers for game film: recognising YouTube links (for thumbnails and opening the YouTube app) and
// showing file sizes.

// The video id from the usual YouTube link shapes: watch?v=, youtu.be/, /live/, /shorts/ and /embed/.
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m =
    /youtu\.be\/([\w-]{11})/.exec(url) ??
    /youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|shorts\/|embed\/)([\w-]{11})/.exec(url);
  return m ? m[1] : null;
}

export function youtubeThumbnail(url: string | null | undefined): string | null {
  const id = youtubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

// "Google Drive", "Hudl", "Vimeo" or the bare website name, to label a link.
export function linkSource(url: string | null | undefined): string {
  if (!url) return 'Link';
  if (youtubeId(url)) return 'YouTube';
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (host.includes('drive.google')) return 'Google Drive';
    if (host.includes('hudl')) return 'Hudl';
    if (host.includes('vimeo')) return 'Vimeo';
    if (host.includes('facebook') || host.includes('fb.watch')) return 'Facebook';
    return host;
  } catch {
    return 'Link';
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

export const TITLE_SUGGESTIONS = ['Full game', '1st half', '2nd half', 'Highlights', 'Q4 only'];
