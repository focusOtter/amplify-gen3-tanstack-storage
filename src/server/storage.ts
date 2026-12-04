import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type _Object,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createServerAuth } from '@aws-amplifygen3/auth-js/server'

const bucket = () => {
  const name = process.env.BUCKET_NAME
  if (!name) throw new Error('BUCKET_NAME is not set')
  return name
}

const s3 = new S3Client({ region: process.env.BUCKET_REGION })

export async function requireUserId(request: Request): Promise<string | null> {
  const backendUrl = process.env.AMPLIFY_BACKEND_URL!
  const auth = createServerAuth({
    baseUrl: `${backendUrl}/auth`,
    publishableKey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    headers: request,
  })
  const { data } = await auth.getUser()
  return data.user?.id ?? null
}

const prefixFor = (userId: string) => `users/${userId}/`

export async function listFiles(userId: string) {
  const Contents: _Object[] = []
  let ContinuationToken: string | undefined
  do {
    const page = await s3.send(
      new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefixFor(userId), ContinuationToken }),
    )
    Contents.push(...(page.Contents ?? []))
    ContinuationToken = page.NextContinuationToken
  } while (ContinuationToken)
  return Promise.all(
    Contents.map(async (o) => ({
      key: o.Key!,
      name: o.Key!.slice(prefixFor(userId).length).replace(/^[0-9a-f-]{36}-/, ''),
      size: o.Size ?? 0,
      lastModified: o.LastModified?.toISOString() ?? null,
      url: await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket(), Key: o.Key! }), {
        expiresIn: 300,
      }),
    })),
  )
}

export async function createUploadUrl(
  userId: string,
  fileName: string,
  contentType: string,
  contentLength: number,
) {
  const safeName = fileName.replace(/[^\w.-]/g, '_').slice(0, 100)
  const key = `${prefixFor(userId)}${crypto.randomUUID()}-${safeName}`
  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    }),
    { expiresIn: 300 },
  )
  return { key, url }
}

export async function deleteFile(userId: string, key: string) {
  if (!key.startsWith(prefixFor(userId))) return false
  await s3.send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }))
  return true
}
