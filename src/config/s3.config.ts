import { S3Client } from '@aws-sdk/client-s3';
import { config } from './config';

export const s3Client = new S3Client({
  region: config.AWS_REGION,
  credentials: {
    accessKeyId: config.AWS_ACCESS_KEY,
    secretAccessKey: config.AWS_SECRET_KEY,
  },
});

export const s3Config = Object.freeze({
  bucket: config.AWS_S3_BUCKET,
  region: config.AWS_REGION,
  maxFileSizeBytes: 100 * 1024 * 1024,
  allowedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/quicktime',
    'application/pdf',
    'application/octet-stream',
  ],
  presignedUrlExpirySeconds: 3600,
  keyPrefix: {
    image: 'chat/images',
    video: 'chat/videos',
    file: 'chat/files',
  },
});
