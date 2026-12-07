// <define:__ROUTES__>
var define_ROUTES_default = {
  version: 1,
  include: ["/*"],
  exclude: [
    "/assets/*",
    "/creator/*.webp",
    "/creator/*.jpg",
    "/creator/*.png",
    "/creator/*.js",
    "/creator/*.css",
    "/music/*.jpg",
    "/music/*.css",
    "/music/*.js",
    "/music/covers/*",
    "/supabase/*",
    "/scripts/*",
    "/*.xml",
    "/*.txt",
    "/favicon.ico"
  ]
};

// ../../AppData/Local/Temp/bz-e2e/node_modules/wrangler/templates/pages-dev-pipeline.ts
import worker from "C:\\Users\\Administrator\\Desktop\\bailuzhou\\.wrangler\\tmp\\pages-utipKe\\functionsWorker-0.7495919159645537.mjs";
import { isRoutingRuleMatch } from "C:\\Users\\Administrator\\AppData\\Local\\Temp\\bz-e2e\\node_modules\\wrangler\\templates\\pages-dev-util.ts";
export * from "C:\\Users\\Administrator\\Desktop\\bailuzhou\\.wrangler\\tmp\\pages-utipKe\\functionsWorker-0.7495919159645537.mjs";
var routes = define_ROUTES_default;
var pages_dev_pipeline_default = {
  fetch(request, env, context) {
    const { pathname } = new URL(request.url);
    for (const exclude of routes.exclude) {
      if (isRoutingRuleMatch(pathname, exclude)) {
        return env.ASSETS.fetch(request);
      }
    }
    for (const include of routes.include) {
      if (isRoutingRuleMatch(pathname, include)) {
        const workerAsHandler = worker;
        if (workerAsHandler.fetch === void 0) {
          throw new TypeError("Entry point missing `fetch` handler");
        }
        return workerAsHandler.fetch(request, env, context);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
export {
  pages_dev_pipeline_default as default
};
//# sourceMappingURL=0buxni8vjpic.js.map
