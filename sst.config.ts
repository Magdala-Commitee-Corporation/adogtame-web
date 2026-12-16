/// <reference path="./.sst/platform/config.d.ts" />

/**
 * Adogtame web app (React + Vite), served by the shared CloudFront Router
 * created in adogtame-infra. The Router ID is read from SSM.
 */
export default $config({
  app(input) {
    return {
      name: "adogtame-web",
      removal: input?.stage === "prod" ? "retain" : "remove",
      protect: input?.stage === "prod",
      home: "aws",
      providers: {
        aws: { profile: process.env.CI ? undefined : "bier-personal", region: "us-east-1" },
      },
    };
  },
  async run() {
    const distributionId = aws.ssm.getParameterOutput({
      name: `/adogtame/${$app.stage}/router-distribution-id`,
    }).value;
    const router = sst.aws.Router.get("Edge", distributionId);

    const site = new sst.aws.StaticSite("Web", {
      build: { command: "npm run build", output: "dist" },
      environment: { VITE_STAGE: $app.stage },
      router: { instance: router },
    });

    return { url: site.url };
  },
});
