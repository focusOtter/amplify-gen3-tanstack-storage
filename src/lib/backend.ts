import { createClient } from '@aws-amplifygen3/backend-client-js'

export const backend = createClient(
  import.meta.env.VITE_AMPLIFY_BACKEND_URL,
  import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  { auth: { authMode: 'token', sessionStore: 'cookie' } },
)
