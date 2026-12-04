import { createFileRoute } from '@tanstack/react-router'
import { createUploadUrl, deleteFile, listFiles, requireUserId } from '#/server/storage'

const MAX_BYTES = 10 * 1024 * 1024
const unauthorized = () => Response.json({ error: 'Sign in first' }, { status: 401 })

export const Route = createFileRoute('/api/files')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const userId = await requireUserId(request)
        if (!userId) return unauthorized()
        return Response.json({ files: await listFiles(userId) })
      },
      POST: async ({ request }) => {
        const userId = await requireUserId(request)
        if (!userId) return unauthorized()
        const { name, type, size } = (await request.json()) as {
          name?: string
          type?: string
          size?: number
        }
        if (!name || !type?.startsWith('image/')) {
          return Response.json({ error: 'Only image files can be uploaded' }, { status: 400 })
        }
        if (!Number.isInteger(size) || !size || size <= 0 || size > MAX_BYTES) {
          return Response.json({ error: 'Files must be 10 MB or smaller' }, { status: 400 })
        }
        return Response.json(await createUploadUrl(userId, name, type, size))
      },
      DELETE: async ({ request }) => {
        const userId = await requireUserId(request)
        if (!userId) return unauthorized()
        const key = new URL(request.url).searchParams.get('key') ?? ''
        if (!(await deleteFile(userId, key))) {
          return Response.json({ error: 'Not your file' }, { status: 403 })
        }
        return new Response(null, { status: 204 })
      },
    },
  },
})
