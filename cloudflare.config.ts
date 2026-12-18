import { bindings, defineConfig } from "cf/config"

export default defineConfig({
  worker: {
    name: "themattic",
    compatibilityDate: "2026-12-10",
    entrypoint: "./worker/index.ts",
    cache: {
      enabled: false,
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/screens/video/*.mp4", "/screens/music/*.mp3"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  },
})
