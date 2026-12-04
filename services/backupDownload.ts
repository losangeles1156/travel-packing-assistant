import { listRepository } from '../infrastructure/listRepository';

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

/** Saves pending edits, then hands the browser a backup of every trip. Throws a message fit to show the user. */
export async function downloadListBackup(flush: () => Promise<void>): Promise<{ count: number }> {
  try {
    await flush();
  } catch {
    throw new Error('無法保存或下載備份，請確認儲存及下載權限。');
  }
  let blob: Blob;
  let count: number;
  try {
    const backup = await listRepository.backup();
    blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    count = backup.count;
  } catch {
    throw new Error('無法保存或下載備份，請確認儲存及下載權限。');
  }
  if (blob.size > MAX_BACKUP_BYTES) throw new Error('備份超過 50 MB，無法下載可還原的備份；請先移除部分單據影像或資料。');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `travel-packing-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { count };
}
