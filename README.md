# TanStack Start on Amplify Gen 3: auth + S3 storage

A small pilot app (Anna's Dog Grooming photos) that checks how far TanStack Start gets on AWS Amplify Gen 3:

- **Auth:** Amplify Gen 3 built-in email/password auth (`backend.auth` in `amplify.jsonc`). The browser client runs in token mode with a first-party cookie session store, so server routes can read the session with `createServerAuth`.
- **Storage:** Amplify Gen 3 can't create S3 buckets, so `infra/` holds a CDK stack with one private, encrypted bucket. The TanStack Start server route `src/routes/api/files.ts` lists, signs uploads for, and deletes objects under `users/<userId>/` only; the browser uploads straight to S3 with the presigned URL.
- **Deploy:** the Nitro plugin builds `.output`, and `@aws-amplifygen3/adapter-nodejs` packages it into `.output/.amplify` (see `deploy` in `amplify.jsonc`).

## Run locally

```bash
# 1. Create the bucket (once)
cd infra && npm install && npx cdk deploy && cd ..

# 2. Point the app at it and start the local Amplify backend + dev server
export BUCKET_NAME=<BucketName output> BUCKET_REGION=us-east-1   # plus AWS credentials that can use the bucket
npm install
aws amplifygen3 local run
```

Open http://localhost:3000, create an account, and upload a photo.

## Deploy

```bash
aws amplifygen3 create
aws amplifygen3 integration connect s3 --arn <BucketArn output>
aws amplifygen3 deploy
```

Add the app's Amplify domain to the bucket CORS with `npx cdk deploy -c allowedOrigins=http://localhost:3000,https://<app domain>`, and to `backend.auth.trustedOrigins` in `amplify.jsonc`.

### Fallback when `integration connect s3` fails

`integration connect s3` can fail with "Unable to assume the role 'AmplifyGen3ServiceRole' in your account". That account role isn't created or documented by the CLI. The live preview uses this fallback instead:

```bash
aws amplifygen3 env edit --env preview --role-permissions-mode full
aws amplifygen3 var set BUCKET_NAME <BucketName output> -e preview
aws amplifygen3 var set BUCKET_REGION us-east-1 -e preview
aws amplifygen3 deploy
```

In `full` mode the app's server code gets every permission on the environment role (PowerUserAccess), not a policy scoped to the bucket, so use it only for test apps.
