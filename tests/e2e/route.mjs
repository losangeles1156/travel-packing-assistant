/** Opens a checkpoint from the route home, wherever the journey page currently is. */
export async function openCheckpoint(page, name) {
  await page.getByRole('button', { name: '路線', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`^T\\d\\d ${name}，`) }).click();
}
