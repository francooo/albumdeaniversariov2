import * as ImagePicker from 'expo-image-picker';
import type { PickedImage } from './upload';

export class PermissionDenied extends Error {}

const toPicked = (a: ImagePicker.ImagePickerAsset): PickedImage => ({
  uri: a.uri,
  width: a.width,
  height: a.height,
  fileName: a.fileName,
  fileSize: a.fileSize,
  mimeType: a.mimeType,
});

/** Galeria. Devolve [] se a pessoa cancelar. */
export async function pickFromLibrary(multiple: boolean): Promise<PickedImage[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new PermissionDenied('Permita o acesso às fotos nas configurações do aparelho.');
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 30 : 1,
    quality: 1,
  });
  return res.canceled ? [] : res.assets.map(toPicked);
}

/** Câmera. Devolve [] se a pessoa cancelar. */
export async function takePhoto(): Promise<PickedImage[]> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new PermissionDenied('Permita o uso da câmera nas configurações do aparelho.');
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  return res.canceled ? [] : res.assets.map(toPicked);
}
