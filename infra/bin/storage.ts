import { App, CfnOutput, RemovalPolicy, Stack } from "aws-cdk-lib";
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from "aws-cdk-lib/aws-s3";

const app = new App();
const stack = new Stack(app, "AmplifyGen3TanstackStorage", {
  env: { region: process.env.CDK_DEFAULT_REGION ?? "us-east-1" },
});

const allowedOrigins = (app.node.tryGetContext("allowedOrigins") as string | undefined)?.split(",") ?? [
  "http://localhost:3000",
];

const bucket = new Bucket(stack, "Uploads", {
  blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
  encryption: BucketEncryption.S3_MANAGED,
  enforceSSL: true,
  removalPolicy: RemovalPolicy.DESTROY,
  cors: [
    {
      allowedOrigins,
      allowedMethods: [HttpMethods.GET, HttpMethods.PUT],
      allowedHeaders: ["*"],
      maxAge: 3000,
    },
  ],
});

new CfnOutput(stack, "BucketName", { value: bucket.bucketName });
new CfnOutput(stack, "BucketArn", { value: bucket.bucketArn });
