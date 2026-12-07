import { onRequestGet as __api_music_search_js_onRequestGet } from "C:\\Users\\Administrator\\Desktop\\bailuzhou\\functions\\api\\music\\search.js"
import { onRequest as ___middleware_js_onRequest } from "C:\\Users\\Administrator\\Desktop\\bailuzhou\\functions\\_middleware.js"

export const routes = [
    {
      routePath: "/api/music/search",
      mountPath: "/api/music",
      method: "GET",
      middlewares: [],
      modules: [__api_music_search_js_onRequestGet],
    },
  {
      routePath: "/",
      mountPath: "/",
      method: "",
      middlewares: [___middleware_js_onRequest],
      modules: [],
    },
  ]