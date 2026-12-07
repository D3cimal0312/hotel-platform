import { query } from '../db.js';
import { AppError } from '../errors.js';
import { log } from '../logger.js';
import { detectImageType } from '../imageType.js';
import { saveImage, deleteImage } from '../storage.js';
import { getRoom } from './service.js';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// scope is {} for admins and { propertyId } for employees. A room at another hotel
// matches nothing, so the employee gets 404, exactly as for a room that does not exist.
async function findInScope(id, scope) {
  const params = [id];
  let where = 'id = $1';
  if (scope.propertyId) {
    params.push(scope.propertyId);
    where += ' AND property_id = $2';
  }
  const { rows } = await query(`SELECT id, image_url FROM rooms WHERE ${where}`, params);
  if (!rows[0]) throw new AppError(404, 'Room not found');
  return rows[0];
}

export async function setRoomImage(id, file, scope, actorId) {
  const room = await findInScope(id, scope);
  if (!file) throw new AppError(400, 'Attach an image in the "image" field');

  const type = detectImageType(file.buffer);
  if (!type) throw new AppError(400, 'Only PNG, JPEG or WebP images are allowed');

  const url = await saveImage(file.buffer, type.ext);
  try {
    await query('UPDATE rooms SET image_url = $1 WHERE id = $2', [url, id]);
  } catch (err) {
    await deleteImage(url); // do not leave an orphan file behind
    throw err;
  }
  await deleteImage(room.image_url); // the old photo is no longer referenced

  log('room_image_set', { actorId, roomId: id });
  return getRoom(id);
}

export async function removeRoomImage(id, scope, actorId) {
  const room = await findInScope(id, scope);
  await query('UPDATE rooms SET image_url = NULL WHERE id = $1', [id]);
  await deleteImage(room.image_url);
  log('room_image_removed', { actorId, roomId: id });
  return getRoom(id);
}