import type { ApiApiImagegetUploadPolicyResponseBody } from '../api/image.ts';
import type { IImageCropDialogLabels, IPrepareImageFileOptions } from './imageTransform.tsx';

export interface IImageProcessingOverrides {
  crop?: false | IPrepareImageFileOptions['crop'];
  resize?: IPrepareImageFileOptions['resize'];
}

export function resolveImageProcessing(
  processing: ApiApiImagegetUploadPolicyResponseBody['processing'],
  overrides: IImageProcessingOverrides,
  labels: IImageCropDialogLabels,
): Pick<IPrepareImageFileOptions, 'crop' | 'resize'> {
  const crop = overrides.crop;
  const enableCrop = crop === false ? false : crop ? true : processing?.enableCrop === true;
  const sceneResize = processing?.resize;
  const { width, height, fit, background, format, quality } = sceneResize ?? {};
  const resize =
    sceneResize || overrides.resize
      ? {
          ...(width != null ? { width } : {}),
          ...(height != null ? { height } : {}),
          ...(fit != null ? { fit } : {}),
          ...(background != null ? { background } : {}),
          ...(format != null ? { format } : {}),
          ...(quality != null ? { quality } : {}),
          ...Object.fromEntries(
            Object.entries(overrides.resize ?? {}).filter(([, value]) => value !== undefined),
          ),
        }
      : undefined;
  return {
    crop: enableCrop
      ? {
          labels: crop ? crop.labels : labels,
          aspectRatio:
            (crop ? crop.aspectRatio : undefined) ?? processing?.cropAspectRatio ?? undefined,
          shape: (crop ? crop.shape : undefined) ?? processing?.cropShape ?? undefined,
        }
      : undefined,
    resize,
  };
}
